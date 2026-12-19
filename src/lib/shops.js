// 정비소 목록 (대회 데모용 더미)
// live: 실제 정비소 PC(/shop)로 실시간 전달되는 곳 · 나머지는 목록 예시
// 정렬: 단골(등록 정비소) → 거리
export const SHOPS = [
  { id: 'hallim', name: '한림정비', km: 1.2, regular: true, live: true, note: '등록 정비소' },
  { id: 'hyeopjae', name: '협재마린', km: 3.4, note: '오늘 오후 가능' },
  { id: 'jejuport', name: '제주항 엔진센터', km: 18, note: '대형 수리' },
]
export const LIVE_SHOP = SHOPS.find((s) => s.live)

// 부품 제휴 (광고 영역 · AI 판단과 분리 · 첫 화면 · 긴급 화면에는 노출 안 함)
export const PARTNER = { name: '제주마린부품', eta: '오늘 13시 도착' }

// 정비소가 제안하는 기본 예약 시간
export function defaultSlots(now = new Date()) {
  const d0 = new Date(now)
  const d1 = new Date(now)
  d1.setDate(d1.getDate() + 1)
  const at = (d, h) => {
    const x = new Date(d)
    x.setHours(h, 0, 0, 0)
    return x.toISOString()
  }
  const list = [at(d1, 9), at(d1, 14)]
  if (now.getHours() < 14) list.unshift(at(d0, 15))
  else list.push(at(d1, 16))
  return list
}

export function slotLabel(iso, lang = 'ko') {
  const d = new Date(iso)
  const today = new Date()
  const tmr = new Date()
  tmr.setDate(tmr.getDate() + 1)
  const same = (a, b) => a.toDateString() === b.toDateString()
  const day = same(d, today)
    ? { ko: '오늘', en: 'Today', vi: 'Hôm nay', id: 'Hari ini' }[lang]
    : same(d, tmr)
      ? { ko: '내일', en: 'Tomorrow', vi: 'Ngày mai', id: 'Besok' }[lang]
      : `${d.getMonth() + 1}/${d.getDate()}`
  const time = d.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false })
  return { day: day ?? '', time }
}
