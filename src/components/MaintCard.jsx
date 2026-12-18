import { useState } from 'react'
import { getSchedule, markDone } from '../lib/maintenance'

// 교체·점검주기 알림: 지남 · 임박 항목 먼저, D-day 배지, '완료' 누르면 다음 주기 시작
// bare: 팝업 안 (카드 테두리 · 제목 없음) · onChange: 완료 기록 후 목록 전달 (헤더 배지 갱신)
export default function MaintCard({ t, lang, code, bare, onChange }) {
  const [list, setList] = useState(() => getSchedule(code))
  const [all, setAll] = useState(Boolean(bare))
  const [doneId, setDoneId] = useState(null)
  const urgent = list.filter((m) => m.level !== 'ok').length
  const shown = all ? list : list.slice(0, 3)

  function done(id) {
    markDone(code, id)
    const next = getSchedule(code)
    setList(next)
    onChange?.(next)
    setDoneId(id)
    setTimeout(() => setDoneId((cur) => (cur === id ? null : cur)), 2500)
  }

  return (
    <div className={bare ? 'maint bare' : 'card maint'}>
      {!bare && (
        <h2>
          🔔 {t.maint}
          {urgent > 0 && <b className="count">{urgent}</b>}
        </h2>
      )}
      <ul className="maint-list">
        {shown.map((m) => (
          <li key={m.id} className={'maint-item ' + m.level}>
            <span className={'dday ' + m.level}>{t.dday(m.dday)}</span>
            <div className="maint-name">
              <b>{m.label[lang] ?? m.label.ko}</b>
              <small>
                {doneId === m.id ? '✅ ' + t.maintDoneToast : t.every(m.every)}
                {lang !== 'ko' && doneId !== m.id && <span className="ko-sub"> · {m.label.ko}</span>}
              </small>
            </div>
            <button className="maint-done" onClick={() => done(m.id)} disabled={doneId === m.id}>
              {t.maintDone}
            </button>
          </li>
        ))}
      </ul>
      {!bare && (
        <button className="maint-more" onClick={() => setAll((v) => !v)}>
          {all ? t.maintFold + ' ▲' : `${t.maintAll} (${list.length}) ▼`}
        </button>
      )}
    </div>
  )
}
