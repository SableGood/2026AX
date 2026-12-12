// 증상 예시 (선주 화면은 label, 점검원 화면은 '예시 N')
// mock: AI 키 없거나 ?mock=1 일 때 쓰는 샘플 결과 (대회 전 규정: 더미 데이터만)
export const SAMPLES = [
  {
    label: '물이 안 나와요',
    keywords: ['물이 약', '물이 안', '배출', '과열', '온도'],
    text: '엔진 온도가 계속 올라가고 냉각수 배출구에서 물이 약하게 나와요',
    mock: {
      part_id: 'part_water_pump',
      severity: 'high',
      summary: '냉각수 펌프 임펠러 마모 의심 · 엔진 과열 진행 중',
      visual_finding: '사진 없음',
      emergency_steps: ['엔진 회전수 낮추고 공회전', '해수 흡입 밸브 열림 확인', '온도 계속 오르면 엔진 정지 후 정비소 연락'],
      action: '해수 펌프 분해 후 임펠러 교체, 스트레이너 청소',
      required_parts: ['임펠러 1개', '펌프 가스켓 1개'],
    },
  },
  {
    label: '검은 연기가 나요',
    keywords: ['검은 연기', '연기', '출력', '힘이 없'],
    text: '시동은 걸리는데 출력이 떨어지고 검은 연기가 나요',
    mock: {
      part_id: 'part_fuel_injector',
      severity: 'medium',
      summary: '연료 분사노즐 불량 의심 · 연료가 덜 타서 검은 연기',
      visual_finding: '사진 없음',
      emergency_steps: ['회전수 절반 이하로 낮추기', '연료 필터 유리컵에 물·찌꺼기 확인', '가까운 항구로 저속 귀항'],
      action: '분사노즐 분사 상태 점검·세척, 필요 시 교체',
      required_parts: ['분사노즐 1개', '노즐 와셔 4개'],
    },
  },
  {
    label: '바닥에 물이 차요',
    keywords: ['바닥', '차오', '빌지'],
    text: '기관실 바닥에 물이 차오르는데 밖으로 안 빠져요',
    mock: {
      part_id: 'part_bilge_pump',
      severity: 'high',
      summary: '빌지 펌프 작동 불량 · 기관실 침수 위험',
      visual_finding: '사진 없음',
      emergency_steps: ['빌지 펌프 스위치·퓨즈 확인', '손 펌프·바가지로 물 퍼내기', '물이 계속 차면 해경 122 신고'],
      action: '빌지 펌프 모터·플로트 스위치 점검, 교체',
      required_parts: ['빌지 펌프 1개', '플로트 스위치 1개'],
    },
  },
  {
    label: '시동이 안 걸려요',
    keywords: ['시동', '딸깍', '안 돌'],
    text: '시동 버튼을 누르면 딸깍 소리만 나고 엔진이 안 돌아요',
    mock: {
      part_id: 'part_starter_motor',
      severity: 'medium',
      summary: '시동 모터 불량 의심 · 배터리는 정상 가능성',
      visual_finding: '사진 없음',
      emergency_steps: ['배터리 단자 조임·부식 확인', '계기판 불 켜지는지 확인', '두세 번 시도 후 안 되면 예인 요청'],
      action: '시동 모터 솔레노이드·브러시 점검, 교체',
      required_parts: ['시동 모터 1개'],
    },
  },
  {
    label: '기어가 덜컹거려요',
    keywords: ['덜컹', '전진', '후진', '기어', '클러치'],
    text: '전진에서 후진으로 바꿀 때 덜컹거리고 힘이 안 걸려요',
    mock: {
      part_id: 'part_gearbox',
      severity: 'medium',
      summary: '감속기 클러치 미끄러짐 의심',
      visual_finding: '사진 없음',
      emergency_steps: ['중립에서 2초 멈춘 뒤 천천히 변속', '저속으로만 운항', '감속기 오일 양·색 확인'],
      action: '감속기 오일 교환, 클러치판 점검',
      required_parts: ['감속기 오일 4L', '클러치판 1세트'],
    },
  },
  {
    label: '축에서 물이 새요',
    keywords: ['축', '프로펠러', '새요', '누수'],
    text: '프로펠러 축 들어가는 곳에서 물이 계속 새요',
    mock: {
      part_id: 'part_stern_gland',
      severity: 'high',
      summary: '선미관 그랜드패킹 마모 · 누수 과다',
      visual_finding: '사진 없음',
      emergency_steps: ['그랜드 너트 반 바퀴만 조이기', '빌지 펌프 작동 확인', '물이 계속 늘면 저속 귀항·해경 122'],
      action: '그랜드패킹 교체, 축 마모 점검',
      required_parts: ['그랜드패킹 1세트'],
    },
  },
]

// 키워드로 가장 가까운 샘플 결과 고르기 (못 찾으면 첫 번째)
export function mockAnalyze(text, image) {
  const t = text || ''
  const hit =
    SAMPLES.find((s) => t.includes(s.text)) ||
    SAMPLES.find((s) => s.keywords.some((k) => t.includes(k))) ||
    SAMPLES[0]
  const r = { ...hit.mock, mock: true }
  if (image) r.visual_finding = '(샘플) 펌프 하단 물기·녹 흔적, 벨트 장력 정상'
  return new Promise((res) => setTimeout(() => res(r), 600))
}
