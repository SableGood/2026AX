import { costOf, LOST_DAYS, wonShort } from '../lib/costs'

// 지금 고치면 ₩ / 방치하면 최대 ₩ · 잔고장 스노우볼 · 지원금 안내 (예시 데이터)
export default function CostCard({ partId, sail, t }) {
  const c = costOf(partId, sail)
  const range = `${wonShort(c.fix[0])} ~ ${wonShort(c.fix[1])}`
  return (
    <div className="v-panel v-cost">
      <div className="v-panel-h">
        <h2>
          <i className="teal" /> {t.costTitle}
        </h2>
        <span className="v-sample">{t.costSample}</span>
      </div>
      <div className="v-cost-duo">
        <div className="now">
          <small>{t.fixNow}</small>
          <b>{range}</b>
        </div>
        <div className="left">
          <small>{t.ifLeft}</small>
          <b>{wonShort(c.worst)}</b>
          <em>{t.leftBreak(c.tow > 0, LOST_DAYS)}</em>
        </div>
      </div>
      <p className="v-save">💰 {t.saveUp(wonShort(c.save))}</p>
      <div className="v-snow" aria-label={t.snowball}>
        <small>⚠ {t.snowball}</small>
        <ol>
          {c.chain.map((x, i) => (
            <li key={x} style={{ '--i': i }}>
              {x}
            </li>
          ))}
        </ol>
      </div>
      {c.support.length > 0 && (
        <div className="v-support">
          <small>{t.support}</small>
          {c.support.map((s) => (
            <div key={s.name}>
              <b>🏛 {s.name}</b>
              <span>{s.who}</span>
            </div>
          ))}
          <em>{t.supportHelp} ›</em>
        </div>
      )}
    </div>
  )
}
