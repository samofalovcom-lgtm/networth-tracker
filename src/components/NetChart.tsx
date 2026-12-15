import { useEffect, useRef, useState } from 'react'
import { formatMoney, formatShort, monthLabel, snapNet } from '../lib/money'
import type { Snapshot } from '../lib/types'

export function NetChart({ snapshots, currency }: { snapshots: Snapshot[]; currency: string }) {
  const ref = useRef<SVGSVGElement>(null)
  const [size, setSize] = useState({ w: 600, h: 300 })
  const [hover, setHover] = useState<number | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth || 600, h: el.clientHeight || 300 }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const data = [...snapshots].sort((a, b) => a.month.localeCompare(b.month)).map((s) => ({ m: s.month, n: snapNet(s) }))
  const { w: W, h: H } = size

  if (data.length < 2) {
    return (
      <>
        <svg ref={ref} className="chart" role="img" aria-label="График чистого капитала">
          <text x={W / 2} y={H / 2} textAnchor="middle">График появится, когда наберётся два месяца</text>
        </svg>
        <div className="tip">Снимок текущего месяца обновляется сам, когда вы меняете балансы.</div>
      </>
    )
  }

  const pl = 64, pr = 12, pt = 14, pb = 28
  let lo = Math.min(0, ...data.map((d) => d.n))
  let hi = Math.max(...data.map((d) => d.n))
  if (hi === lo) hi = lo + 1
  const pad = (hi - lo) * 0.08
  hi += pad
  if (lo < 0) lo -= pad
  const X = (i: number) => pl + ((W - pl - pr) * i) / (data.length - 1)
  const Y = (v: number) => pt + (H - pt - pb) * (1 - (v - lo) / (hi - lo))
  const pts = data.map((d, i) => ({ ...d, x: X(i), y: Y(d.n) }))
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('')
  const base = Y(Math.max(lo, 0))
  const area = `${line}L${pts[pts.length - 1].x} ${base}L${pts[0].x} ${base}Z`
  const step = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor((W - pl) / 70))))
  const last = pts[pts.length - 1]
  const h = hover != null ? pts[hover] : null

  function move(e: React.PointerEvent<SVGSVGElement>) {
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left
    let best = 0
    pts.forEach((p, i) => { if (Math.abs(p.x - x) < Math.abs(pts[best].x - x)) best = i })
    setHover(best)
  }

  return (
    <>
      <svg ref={ref} className="chart" role="img" aria-label="График чистого капитала по месяцам" onPointerMove={move} onPointerLeave={() => setHover(null)}>
        <defs>
          <linearGradient id="gf" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#8fd3ff" stopOpacity=".35" />
            <stop offset="1" stopColor="#8fd3ff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3].map((k) => {
          const v = lo + ((hi - lo) * k) / 3
          return (
            <g key={k}>
              <line x1={pl} x2={W - pr} y1={Y(v)} y2={Y(v)} stroke="var(--line)" />
              <text x={pl - 8} y={Y(v) + 4} textAnchor="end">{formatShort(v)}</text>
            </g>
          )
        })}
        {lo < 0 && <line x1={pl} x2={W - pr} y1={Y(0)} y2={Y(0)} stroke="var(--pink)" strokeDasharray="4 4" />}
        {pts.map((p, i) =>
          (i % step === 0 && pts.length - 1 - i >= step * 0.6) || i === pts.length - 1 ? (
            <text key={p.m} x={p.x} y={H - 8} textAnchor={i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'middle'}>{monthLabel(p.m)}</text>
          ) : null,
        )}
        <path d={area} fill="url(#gf)" />
        <path d={line} fill="none" stroke="var(--sky)" strokeWidth="2.5" strokeLinejoin="round" />
        <circle cx={last.x} cy={last.y} r="5" fill="var(--pink)" />
        {h && (
          <g>
            <line x1={h.x} x2={h.x} y1={pt} y2={H - pb} stroke="var(--mute)" strokeDasharray="3 3" />
            <circle cx={h.x} cy={h.y} r="5" fill="#fff" />
          </g>
        )}
      </svg>
      <div className="tip">
        {h ? <>{monthLabel(h.m)}: <b>{formatMoney(h.n, currency)}</b></> : 'Снимок текущего месяца обновляется сам, когда вы меняете балансы.'}
      </div>
    </>
  )
}
