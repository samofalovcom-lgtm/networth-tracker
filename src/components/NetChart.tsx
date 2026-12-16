import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { formatMoney, formatShort, monthLabel, snapNet } from '../lib/money'
import type { Snapshot } from '../lib/types'

type Range = '3' | '6' | '12' | 'all'
const RANGES: [Range, string][] = [['3', '3 мес'], ['6', '6 мес'], ['12', 'Год'], ['all', 'Всё']]

/** Smooth path through points without overshoot (monotone cubic, Fritsch–Carlson). */
function smooth(p: { x: number; y: number }[]): string {
  if (p.length < 3) return p.map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join('')
  const n = p.length
  const d = p.slice(0, -1).map((q, i) => (p[i + 1].y - q.y) / (p[i + 1].x - q.x))
  const m = p.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2))
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b
    if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i] }
  }
  let out = `M${p[0].x.toFixed(1)} ${p[0].y.toFixed(1)}`
  for (let i = 0; i < n - 1; i++) {
    const h = (p[i + 1].x - p[i].x) / 3
    out += `C${(p[i].x + h).toFixed(1)} ${(p[i].y + m[i] * h).toFixed(1)} ${(p[i + 1].x - h).toFixed(1)} ${(p[i + 1].y - m[i + 1] * h).toFixed(1)} ${p[i + 1].x.toFixed(1)} ${p[i + 1].y.toFixed(1)}`
  }
  return out
}

export function NetChart({ snapshots, currency }: { snapshots: Snapshot[]; currency: string }) {
  const ref = useRef<SVGSVGElement>(null)
  const [size, setSize] = useState({ w: 600, h: 260 })
  const [hover, setHover] = useState<number | null>(null)
  const [range, setRange] = useState<Range>('12')

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth || 600, h: el.clientHeight || 260 }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const all = [...snapshots].sort((a, b) => a.month.localeCompare(b.month)).map((s) => ({ m: s.month, n: snapNet(s) }))
  const data = range === 'all' ? all : all.slice(-Number(range) - 1)
  const { w: W, h: H } = size
  const enough = data.length >= 2

  const pl = 72, pr = 12, pt = 12, pb = 28
  let lo = enough ? Math.min(...data.map((d) => d.n)) : 0
  let hi = enough ? Math.max(...data.map((d) => d.n)) : 1
  if (hi === lo) { hi += 1; lo -= 1 }
  const pad = (hi - lo) * 0.12
  hi += pad
  lo -= pad
  const X = (i: number) => pl + ((W - pl - pr) * i) / Math.max(1, data.length - 1)
  const Y = (v: number) => pt + (H - pt - pb) * (1 - (v - lo) / (hi - lo))
  const pts = data.map((d, i) => ({ ...d, x: X(i), y: Y(d.n) }))
  const line = smooth(pts)
  const area = enough ? `${line}L${pts[pts.length - 1].x} ${H - pb}L${pts[0].x} ${H - pb}Z` : ''
  const step = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor((W - pl) / 76))))
  const sel = hover != null && pts[hover] ? pts[hover] : null
  const last = pts[pts.length - 1]
  const growing = enough && last.n >= pts[0].n
  const stroke = growing ? 'var(--primary)' : 'var(--neg)'

  function move(e: PointerEvent<SVGSVGElement>) {
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left
    let best = 0
    pts.forEach((p, i) => { if (Math.abs(p.x - x) < Math.abs(pts[best].x - x)) best = i })
    setHover(best)
  }
  function key(e: KeyboardEvent<SVGSVGElement>) {
    if (!pts.length) return
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      const cur = hover ?? pts.length - 1
      setHover(Math.min(pts.length - 1, Math.max(0, cur + (e.key === 'ArrowRight' ? 1 : -1))))
    }
    if (e.key === 'Home') setHover(0)
    if (e.key === 'End') setHover(pts.length - 1)
  }

  return (
    <div className="chart-wrap">
      <div className="card-head">
        <div>
          <h2>Динамика капитала</h2>
          <p className="muted small">{enough ? `${monthLabel(data[0].m)} — ${monthLabel(last.m)}` : 'Нужно минимум два месяца данных'}</p>
        </div>
        <div className="seg" aria-label="Период графика">
          {RANGES.map(([r, label]) => (
            <button key={r} type="button" aria-pressed={range === r} onClick={() => { setRange(r); setHover(null) }}>{label}</button>
          ))}
        </div>
      </div>
      <svg
        ref={ref}
        className="chart"
        role="img"
        tabIndex={enough ? 0 : -1}
        aria-label={enough ? `График чистого капитала. Стрелки влево и вправо — переход по месяцам. Сейчас ${formatMoney(last.n, currency)}` : 'График чистого капитала: пока недостаточно данных'}
        onPointerMove={enough ? move : undefined}
        onPointerLeave={() => setHover(null)}
        onKeyDown={key}
        onBlur={() => setHover(null)}
      >
        <defs>
          <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: stroke }} stopOpacity=".18" />
            <stop offset="1" style={{ stopColor: stroke }} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3].map((k) => {
          const v = lo + ((hi - lo) * k) / 3
          return (
            <g key={k}>
              <line x1={pl} x2={W - pr} y1={Y(v)} y2={Y(v)} stroke="var(--grid)" strokeDasharray="2 4" />
              {enough && <text x={pl - 10} y={Y(v) + 4} textAnchor="end">{formatShort(v)}</text>}
            </g>
          )
        })}
        {!enough && <text x={W / 2} y={H / 2} textAnchor="middle">График появится, когда наберётся два месяца</text>}
        {enough && lo < 0 && hi > 0 && <line x1={pl} x2={W - pr} y1={Y(0)} y2={Y(0)} stroke="var(--neg)" strokeDasharray="4 4" opacity=".6" />}
        {pts.map((p, i) =>
          (i % step === 0 && pts.length - 1 - i >= step * 0.6) || i === pts.length - 1 ? (
            <text key={p.m} x={p.x} y={H - 8} textAnchor={i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'middle'}>{monthLabel(p.m)}</text>
          ) : null,
        )}
        {enough && (
          <>
            <path d={area} fill="url(#area)" />
            <path d={line} fill="none" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
            {!sel && <circle cx={last.x} cy={last.y} r="5" fill={stroke} stroke="var(--card-solid)" strokeWidth="2" />}
          </>
        )}
        {sel && (
          <g>
            <line x1={sel.x} x2={sel.x} y1={pt} y2={H - pb} stroke="#94A3B8" strokeDasharray="3 3" />
            <circle cx={sel.x} cy={sel.y} r="6" fill="var(--card-solid)" stroke={stroke} strokeWidth="3" />
          </g>
        )}
      </svg>
      <div className="chart-tip" aria-live="polite">
        {sel ? <>{monthLabel(sel.m)}: <b>{formatMoney(sel.n, currency)}</b></> : enough ? 'Наведите на график или выберите его и листайте стрелками' : 'Снимок текущего месяца сохраняется автоматически при изменении балансов'}
      </div>
    </div>
  )
}
