// 부품 정보 (규격 · 교체 주기 · 마지막 교체 · 제주 수급) · 선주 결과 화면 · 정비소 접수함 공용
// p: fleet.js mergePart() 또는 snapshot().part
const d8 = (iso) => (iso ? iso.slice(0, 10).replaceAll('-', '.') : '-')

export function ddayText(p) {
  if (p?.dday == null) return null
  return p.dday < 0 ? `${-p.dday}일 지남` : p.dday === 0 ? '오늘' : `D-${p.dday}`
}

export default function PartInfo({ p, shop = false, title }) {
  if (!p) return null
  const level = p.dday == null ? 'na' : p.dday < 0 ? 'over' : p.dday <= 30 ? 'soon' : 'ok'
  const dd = ddayText(p)
  const rows = [
    ['장착 부품', p.model],
    ['규격', p.spec && p.spec !== '-' ? p.spec : null],
    ['교체 주기', p.cycle && p.cycle !== '-' ? p.cycle : null],
    ['마지막 교체', p.last ? d8(p.last) : p.installed === false ? '등록 안 됨' : '기록 없음'],
    ['다음 교체', p.next ? `${d8(p.next)}${dd ? ' · ' + dd : ''}` : null],
    ...(shop
      ? [
          ['도내 재고', p.jeju_stock && p.jeju_stock !== '-' ? p.jeju_stock : null],
          ['공급처', p.supplier ?? p.jeju_supplier],
          ['조달 기간', p.lead_time && p.lead_time !== '-' ? p.lead_time : null],
          ['예상 부품가', p.price_range && p.price_range !== '확인 필요' && p.price_range !== '-' ? p.price_range : null],
        ]
      : []),
  ].filter(([, v]) => v)
  return (
    <div className={'p-info' + (shop ? ' shop' : '')}>
      <div className="p-info-h">
        <b>{title ?? p.label}</b>
        {dd && <em className={'p-dd ' + level}>{dd}</em>}
        {!p.verified && <em className="draft">주기 초안 · 검수 필요</em>}
      </div>
      <dl>
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
