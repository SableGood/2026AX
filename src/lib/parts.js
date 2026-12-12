// 부품 ID는 대소문자까지 .glb 메쉬 이름과 똑같아야 합니다.
// 기존 9개 ID(engine_body + 8개 부품)는 절대 바꾸지 마세요. 새 부품은 아래에 추가만 합니다.
// hint 는 Gemini 프롬프트에 그대로 들어가서, 증상 → 부품 판별 정확도를 올립니다.
export const BODY_ID = 'engine_body'

// 계통(시스템) 순서 = 화면에 보이는 그룹 순서
export const SYSTEMS = ['냉각', '연료', '윤활', '전기·시동', '배기·흡기', '동력전달', '배수']

export const PARTS = [
  // 냉각 계통: 해수 흡입 → 스트레이너 → 해수 펌프 → 열교환기 → 배기 엘보로 배출
  { id: 'part_sea_strainer', label: '해수 스트레이너', system: '냉각', hint: '해수 흡입구 여과기. 비닐·해초 등 이물질 막힘. 배출수가 약하거나 안 나옴' },
  { id: 'part_water_pump', label: '냉각수 펌프', system: '냉각', hint: '해수 펌프 임펠러 마모·파손. 냉각수 배출이 약하고 엔진 과열, 펌프 쪽 누수' },
  { id: 'part_heat_exchanger', label: '열교환기', system: '냉각', hint: '청수-해수 열교환기 막힘·부식. 배출수는 나오는데 엔진 온도가 높음, 청수 감소' },
  // 연료 계통
  { id: 'part_fuel_filter', label: '연료 필터', system: '연료', hint: '연료 필터·유수분리기 막힘이나 물 혼입. 출력 저하, 시동 꺼짐, RPM 불안정' },
  { id: 'part_fuel_injector', label: '연료 분사노즐', system: '연료', hint: '분사노즐(인젝터) 불량. 검은 연기, 노킹 소리, 엔진 부조, 연비 악화' },
  // 윤활
  { id: 'part_oil_filter', label: '오일 필터', system: '윤활', hint: '엔진오일 필터 막힘. 오일 압력 저하, 오일 경고등, 오일 오염' },
  // 전기·시동
  { id: 'part_alternator_belt', label: '발전기 벨트', system: '전기·시동', hint: '발전기(알터네이터) 벨트 늘어짐·마모. 끼익 소리, 충전 안 됨, 배터리 경고등' },
  { id: 'part_starter_motor', label: '시동 모터', system: '전기·시동', hint: '시동 모터 불량. 시동 시 딸깍 소리만 나고 크랭킹 안 됨' },
  { id: 'part_battery', label: '배터리', system: '전기·시동', hint: '배터리 방전·단자 부식. 크랭킹이 약함, 전압 낮음, 계기판 꺼짐' },
  // 배기·흡기
  { id: 'part_turbocharger', label: '과급기(터보)', system: '배기·흡기', hint: '터보차저 불량. 휘파람·쇳소리, 출력 저하, 흰색·청색 연기, 오일 누유' },
  { id: 'part_exhaust_elbow', label: '배기 엘보', system: '배기·흡기', hint: '배기 엘보 부식·카본 막힘. 배기 쪽 누수, 배기 연기 증가, 배압 상승' },
  // 동력전달
  { id: 'part_gearbox', label: '감속기(클러치)', system: '동력전달', hint: '감속기·클러치 불량. 전후진 전환 불량, 미끄러짐, 덜컹거림, 기어 소음' },
  { id: 'part_stern_gland', label: '선미관 그랜드', system: '동력전달', hint: '추진축이 선체를 관통하는 그랜드패킹. 축 주변 누수 과다, 발열, 기관실 침수' },
  // 배수
  { id: 'part_bilge_pump', label: '빌지 펌프', system: '배수', hint: '기관실 바닥 빌지 배수 펌프. 바닥에 물이 차는데 배출 안 됨, 펌프 작동음 없음' },
]

export const PART_IDS = PARTS.map((p) => p.id)
export const partById = (id) => PARTS.find((p) => p.id === id)

// 빌지 펌프 위치 슬롯 (엔진 기준 상대 좌표, 미터. +x 선수 / -x 선미, +z 우현 / -z 좌현)
// 키 이름은 AI 슬롯 JSON 값과 맞추기 위해 그대로 둡니다.
export const SLOTS = {
  bottom_left: [0.75, -0.3, -0.22],
  bottom_right: [0.75, -0.3, 0.22],
  back_left: [-1.55, -0.24, -0.18],
  back_right: [-1.55, -0.24, 0.18],
}

export const SLOT_LABELS = {
  bottom_left: '앞쪽·좌현',
  bottom_right: '앞쪽·우현',
  back_left: '뒤쪽·좌현',
  back_right: '뒤쪽·우현',
}

export const SEVERITY = {
  low: { label: '낮음', color: '#3fae6b' },
  medium: { label: '보통', color: '#e0a526' },
  high: { label: '높음', color: '#e5483b' },
}
