// 거점 정비소 목록 (대회 데모용 더미 · 위치는 항구 근처 예시)
// live: 실제 정비소 PC(/shop)로 실시간 전달되는 곳 · 나머지는 목록 예시
// load: 이번 주 예약 혼잡도 0 여유 · 1 보통 · 2 혼잡 (예시)
export const SHOPS = [
  { id: 'hallim', name: '한림정비', lat: 33.4135, lng: 126.266, regular: true, live: true, load: 1, tags: ['엔진', '냉각', '전기'], note: '등록 정비소' },
  { id: 'hyeopjae', name: '협재마린', lat: 33.3945, lng: 126.2405, load: 0, tags: ['엔진', '전기'], note: '오늘 오후 가능' },
  { id: 'aewol', name: '애월선박수리', lat: 33.4655, lng: 126.3093, load: 1, tags: ['선체', '추진축'], note: '상가(上架) 가능' },
  { id: 'moseulpo', name: '모슬포 기관정비', lat: 33.216, lng: 126.253, load: 2, tags: ['엔진', '감속기'], note: '이번 주 혼잡' },
  { id: 'jejuport', name: '제주항 엔진센터', lat: 33.5185, lng: 126.5335, load: 1, tags: ['엔진 분해', '터보'], note: '대형 수리' },
  { id: 'seogwipo', name: '서귀포 마린서비스', lat: 33.2393, lng: 126.562, load: 0, tags: ['엔진', '전기', '선체'], note: '출장 수리' },
  { id: 'seongsan', name: '성산 어선정비', lat: 33.4716, lng: 126.93, load: 0, tags: ['엔진', '냉각'], note: '주말 운영' },
]
export const LIVE_SHOP = SHOPS.find((s) => s.live)

// 선적항 좌표 (거리 계산 기준)
export const PORTS = {
  한림항: { lat: 33.4135, lng: 126.2615 },
  서귀포항: { lat: 33.2393, lng: 126.5685 },
  애월항: { lat: 33.4655, lng: 126.3123 },
}

export function kmBetween(a, b) {
  const R = 6371
  const rad = (x) => (x * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

// 기준 위치에서 가까운 순 · 단골(등록 정비소)은 맨 위
export function shopsNear(from) {
  const at = from ?? PORTS.한림항
  return SHOPS.map((s) => ({ ...s, km: Math.round(kmBetween(at, s) * 10) / 10 })).sort((a, b) => (b.regular ? 1 : 0) - (a.regular ? 1 : 0) || a.km - b.km)
}
export const LIVE_KM = (from) => shopsNear(from).find((s) => s.live)?.km ?? 1.2

// 부품 제휴 (광고 영역 · AI 판단과 분리 · 첫 화면 · 긴급 화면에는 노출 안 함)
export const PARTNER = { name: '제주마린부품', eta: '오늘 13시 도착' }

// 정비소가 제안하는 기본 예약 시간
export function defaultSlots(now = new Date()) {
  const d0 = new Date(now)
  const d1 = new Date(now)
  d1.setDate(d1.getDate() + 1)
  const d2 = new Date(now)
  d2.setDate(d2.getDate() + 2)
  const at = (d, h) => {
    const x = new Date(d)
    x.setHours(h, 0, 0, 0)
    return x.toISOString()
  }
  const list = [at(d1, 9), at(d1, 14), at(d2, 10)]
  if (now.getHours() < 14) list.unshift(at(d0, 15))
  else list.push(at(d2, 15))
  return list
}

// 예약 분산 추천 (규칙 기반 · 기상 · 조업 일정 데모 데이터)
// 풍랑 예보일 = 출항 못한 배 정비 몰림 · 이른 아침 = 입항 직후 몰림 · 출항 전날 오후 = 조업 지장 없음
// 실제 서비스: 기상청 해상예보 · 금어기 일정 · 정비소 예약 현황 연동 예정
export function demandOf(iso, now = new Date()) {
  const d = new Date(iso)
  const day = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86400000)
  const h = d.getHours()
  let load = 0
  const why = []
  if (day === 1) {
    load += 2
    why.push('wind') // 내일 풍랑주의보 예보 (데모)
  }
  if (h < 11) {
    load += 1
    why.push('morning')
  }
  if (day === 0) why.push('today')
  return { load: Math.min(load, 2), why }
}

export function recommendSlot(slots, now = new Date()) {
  if (!slots?.length) return null
  const scored = slots.map((s) => ({ s, ...demandOf(s, now) }))
  const best = [...scored].sort((a, b) => a.load - b.load || new Date(a.s) - new Date(b.s))[0]
  return { slot: best.s, load: best.load, scored }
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
