// 예상 비용 (대회 데모용 예시 · 추정치) · 실제 견적 아님
// fix: 지금 고치면 (부품 + 공임, 최소~최대) · neglect: 방치 시 2차 손상 수리비
// chain: 잔고장 → 큰 고장 진행 (스노우볼) · 출처 확보 전까지 화면에 '예시' 표시
// 단위: 원
export const TOW = 1_200_000 // 예인 1회 (예시)
export const LOST_DAY = 500_000 // 조업 손실 1일 (예시)
export const LOST_DAYS = 3 // 큰 고장 시 조업 중단 일수 (예시)

const C = {
  part_sea_strainer: { fix: [30_000, 80_000], neglect: 4_000_000, tow: true, chain: ['스트레이너 막힘', '냉각수 부족', '엔진 과열', '헤드 손상 · 견인'] },
  part_water_pump: { fix: [150_000, 400_000], neglect: 8_000_000, tow: true, chain: ['임펠러 마모', '냉각수 부족', '엔진 과열', '헤드 손상 · 견인'] },
  part_heat_exchanger: { fix: [300_000, 1_200_000], neglect: 8_000_000, tow: true, chain: ['열교환기 막힘', '엔진 과열', '가스켓 손상', '엔진 분해 수리'] },
  part_fuel_filter: { fix: [30_000, 100_000], neglect: 3_000_000, tow: true, chain: ['필터 막힘', '출력 저하', '연료펌프 · 노즐 손상', '해상 정지 · 견인'] },
  part_fuel_injector: { fix: [400_000, 1_500_000], neglect: 6_000_000, tow: false, chain: ['노즐 불량', '불완전 연소', '피스톤 · 링 손상', '엔진 분해 수리'] },
  part_oil_filter: { fix: [50_000, 150_000], neglect: 15_000_000, tow: true, chain: ['필터 막힘', '오일 압력 저하', '베어링 소착', '엔진 교체'] },
  part_alternator_belt: { fix: [50_000, 150_000], neglect: 1_500_000, tow: true, chain: ['벨트 늘어짐', '충전 안 됨 · 펌프 약해짐', '배터리 방전 · 과열', '해상 정지 · 견인'] },
  part_starter_motor: { fix: [400_000, 1_000_000], neglect: 2_000_000, tow: false, chain: ['시동 모터 불량', '시동 실패 반복', '배터리 · 링기어 손상', '출항 불가'] },
  part_battery: { fix: [150_000, 400_000], neglect: 1_000_000, tow: true, chain: ['단자 부식 · 방전', '시동 약함', '해상 재시동 실패', '견인'] },
  part_turbocharger: { fix: [1_000_000, 3_000_000], neglect: 10_000_000, tow: false, chain: ['터보 이상음', '오일 누유', '날개 파손 · 이물 유입', '엔진 내부 손상'] },
  part_exhaust_elbow: { fix: [300_000, 900_000], neglect: 8_000_000, tow: true, chain: ['엘보 부식', '배기 누설 · 누수', '해수 역류', '엔진 손상 · 견인'] },
  part_gearbox: { fix: [800_000, 3_000_000], neglect: 6_000_000, tow: true, chain: ['클러치 미끄러짐', '기어 마모', '전후진 불가', '해상 정지 · 견인'] },
  part_stern_gland: { fix: [100_000, 400_000], neglect: 20_000_000, tow: true, chain: ['그랜드 누수', '빌지 증가', '기관실 침수', '선박 기능 상실'] },
  part_bilge_pump: { fix: [150_000, 400_000], neglect: 20_000_000, tow: true, chain: ['빌지 펌프 고장', '바닥 물 고임', '기관실 침수', '선박 기능 상실'] },
  engine_body: { fix: [500_000, 2_000_000], neglect: 15_000_000, tow: true, chain: ['이상 신호', '부품 2차 손상', '엔진 큰 고장', '엔진 교체 · 견인'] },
}

// 지원금 · 보조금 안내 (예시 · 자격 · 비율 · 공고 시기 확인 필요)
// 신청 도움(대행)은 수수료 수익원 후보
const SUPPORT = {
  engine: { name: '노후 어선 기관 · 장비 교체 지원', who: '해양수산부 · 지자체 (공고 확인)' },
  safety: { name: '어선 안전장비 보급 지원', who: '지자체 · 수협 (공고 확인)' },
  insure: { name: '어선보험 · 예인 비용 보상', who: '수협 어선보험 가입 시' },
}
const ENGINE_PARTS = ['engine_body', 'part_turbocharger', 'part_gearbox', 'part_fuel_injector', 'part_heat_exchanger']
const SAFETY_PARTS = ['part_bilge_pump', 'part_battery', 'part_stern_gland']

export function costOf(partId, sail = 'check') {
  const c = C[partId] ?? C.engine_body
  const tow = c.tow || sail === 'stop' ? TOW : 0
  const lost = LOST_DAY * LOST_DAYS
  const worst = c.neglect + tow + lost
  const support = [
    ENGINE_PARTS.includes(partId) && SUPPORT.engine,
    SAFETY_PARTS.includes(partId) && SUPPORT.safety,
    tow > 0 && SUPPORT.insure,
  ].filter(Boolean)
  return { fix: c.fix, neglect: c.neglect, tow, lost, worst, save: worst - c.fix[1], chain: c.chain, support }
}

// ₩ 표시: 1만원 단위 반올림 · 100만원 이상은 '만원'
export function wonShort(n) {
  const man = Math.round(n / 10_000)
  if (man >= 100) return `${man.toLocaleString('ko-KR')}만원`
  return `${man}만원`
}
