// 부품 ID는 대소문자까지 .glb 메쉬 이름과 똑같아야 합니다.
export const BODY_ID = 'engine_body'

export const PARTS = [
  { id: 'part_water_pump', label: '냉각수 펌프' },
  { id: 'part_fuel_filter', label: '연료 필터' },
  { id: 'part_oil_filter', label: '오일 필터' },
  { id: 'part_alternator_belt', label: '발전기 벨트' },
  { id: 'part_heat_exchanger', label: '열교환기' },
  { id: 'part_starter_motor', label: '시동 모터' },
  { id: 'part_exhaust_elbow', label: '배기 엘보' },
  { id: 'part_bilge_pump', label: '빌지 펌프' },
]

export const PART_IDS = PARTS.map((p) => p.id)

// 본체 기준 상대 구역 슬롯 (AI가 판별한 슬롯 JSON의 값과 맞춥니다)
export const SLOTS = {
  bottom_left: [-1.8, -0.6, 0.8],
  bottom_right: [1.8, -0.6, 0.8],
  back_left: [-1.8, -0.6, -1.2],
  back_right: [1.8, -0.6, -1.2],
}
