import { plural } from '../lib/groups'
import { byCurrency, formatMoney } from '../lib/money'
import { CURRENCY_NAMES, CURRENCY_SYMBOLS, type Account, type Settings } from '../lib/types'

/** What is actually held in each currency: in that currency, and its value in the base one. */
export function Currencies({ accounts, settings, assetsTotal, onRates }: { accounts: Account[]; settings: Settings; assetsTotal: number; onRates: () => void }) {
  const list = byCurrency(accounts, settings)
  const base = settings.base_currency
  if (!list.length) return null
  return (
    <section className="card span-12" aria-labelledby="cur-h">
      <div className="card-head">
        <div>
          <h2 id="cur-h">По валютам</h2>
          <p className="muted small">Сколько реально лежит в каждой валюте, за вычетом долгов в ней</p>
        </div>
        <button className="ghost" onClick={onRates}>Курсы валют</button>
      </div>
      <ul className="cur-grid">
        {list.map((h) => {
          const share = assetsTotal > 0 && h.assetsBase != null ? Math.round((h.assetsBase / assetsTotal) * 100) : null
          return (
            <li key={h.currency} className="cur-tile">
              <div className="cur-top">
                <span className="cur-badge" aria-hidden="true">{CURRENCY_SYMBOLS[h.currency] ?? h.currency.charAt(0)}</span>
                <span className="cur-name">{CURRENCY_NAMES[h.currency] ?? h.currency}<span className="muted small"> · {plural(h.accounts)}</span></span>
              </div>
              <div className={`cur-amount num ${h.net < 0 ? 'neg' : ''}`}>{formatMoney(h.net, h.currency)}</div>
              <div className="cur-sub small">
                {h.currency === base ? (
                  <span className="muted">основная валюта</span>
                ) : h.netBase != null ? (
                  <span className="muted num">≈ {formatMoney(h.netBase, base)}</span>
                ) : (
                  <button className="link neg" onClick={onRates}>задать курс {h.currency}</button>
                )}
              </div>
              {h.liabilities > 0 && <div className="cur-sub small muted num">активы {formatMoney(h.assets, h.currency)} · долги {formatMoney(h.liabilities, h.currency)}</div>}
              {share != null && (
                <div className="share">
                  <div className="split-bar"><i style={{ width: `${share}%`, background: 'var(--primary)' }} /></div>
                  <span className="muted small">{share}% всех активов</span>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
