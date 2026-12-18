// 증상 예시 (선주 화면은 label, 점검원 화면은 '예시 N')
// mock: AI 키 없거나 ?mock=1 일 때 쓰는 샘플 결과 (대회 전 규정: 더미 데이터만)
export const SAMPLES = [
  {
    label: '물이 안 나와요',
    keywords: ['물이 약', '물이 안', '배출', '과열', '온도'],
    text: '엔진 온도가 계속 올라가고 냉각수 배출구에서 물이 약하게 나와요',
    mock: {
      part_id: 'part_water_pump',
      sail: 'check',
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
      sail: 'check',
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
      sail: 'stop',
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
      sail: 'stop',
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
      sail: 'check',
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
      sail: 'check',
      severity: 'high',
      summary: '선미관 그랜드패킹 마모 · 누수 과다',
      visual_finding: '사진 없음',
      emergency_steps: ['그랜드 너트 반 바퀴만 조이기', '빌지 펌프 작동 확인', '물이 계속 늘면 저속 귀항·해경 122'],
      action: '그랜드패킹 교체, 축 마모 점검',
      required_parts: ['그랜드패킹 1세트'],
    },
  },
]

// 샘플 결과의 선원 언어 번역 (SAMPLES 순서 · AI 번역 초안)
// 외국어 키워드: 선원 언어로 입력해도 샘플 매칭
const MOCK_TR = [
  {
    keywords: ['no water', 'overheat', 'không ra nước', 'nóng máy', 'air tidak keluar', 'panas'],
    en: { summary: 'Water pump impeller worn · engine overheating', emergency_steps: ['Lower RPM and idle', 'Check sea water valve is open', 'If temperature keeps rising, stop engine and call shop'] },
    vi: { summary: 'Cánh bơm nước bị mòn · máy đang quá nóng', emergency_steps: ['Giảm ga, chạy không tải', 'Kiểm tra van hút nước biển đang mở', 'Nhiệt độ vẫn tăng thì tắt máy, gọi xưởng'] },
    id: { summary: 'Impeler pompa air aus · mesin kepanasan', emergency_steps: ['Turunkan RPM, mesin idle', 'Cek katup air laut terbuka', 'Suhu terus naik: matikan mesin, hubungi bengkel'] },
  },
  {
    keywords: ['black smoke', 'khói đen', 'asap hitam'],
    en: { summary: 'Fuel injector problem · fuel not burning fully', emergency_steps: ['Keep RPM under half', 'Check fuel filter bowl for water or dirt', 'Return to nearest port slowly'] },
    vi: { summary: 'Kim phun có vấn đề · nhiên liệu cháy không hết', emergency_steps: ['Giữ ga dưới một nửa', 'Xem cốc lọc dầu có nước, cặn không', 'Chạy chậm về cảng gần nhất'] },
    id: { summary: 'Injektor bermasalah · bahan bakar tidak terbakar sempurna', emergency_steps: ['RPM di bawah setengah', 'Cek gelas filter solar ada air/kotoran', 'Pelan-pelan kembali ke pelabuhan terdekat'] },
  },
  {
    keywords: ['bilge', 'flood', 'ngập', 'nước vào', 'air masuk', 'banjir'],
    en: { summary: 'Bilge pump not working · risk of flooding', emergency_steps: ['Check bilge pump switch and fuse', 'Bail water out by hand pump or bucket', 'If water keeps rising, call Coast Guard 122'] },
    vi: { summary: 'Bơm la canh hỏng · nguy cơ ngập buồng máy', emergency_steps: ['Kiểm tra công tắc, cầu chì bơm', 'Tát nước bằng bơm tay hoặc xô', 'Nước vẫn dâng thì gọi Cảnh sát biển 122'] },
    id: { summary: 'Pompa bilga mati · bahaya ruang mesin kebanjiran', emergency_steps: ['Cek saklar dan sekring pompa', 'Kuras air pakai pompa tangan/ember', 'Air terus naik: hubungi Coast Guard 122'] },
  },
  {
    keywords: ["won't start", 'start', 'click', 'không nổ', 'tidak hidup', 'starter'],
    en: { summary: 'Starter motor problem · battery may be OK', emergency_steps: ['Check battery terminals are tight and clean', 'Check dashboard lights turn on', 'Try 2–3 times, then ask for a tow'] },
    vi: { summary: 'Mô tơ đề có vấn đề · ắc quy có thể vẫn tốt', emergency_steps: ['Kiểm tra cọc ắc quy chặt, không gỉ', 'Xem đèn bảng điều khiển có sáng', 'Thử 2–3 lần, không được thì gọi kéo'] },
    id: { summary: 'Motor starter bermasalah · aki mungkin normal', emergency_steps: ['Cek terminal aki kencang dan bersih', 'Cek lampu panel menyala', 'Coba 2–3 kali, lalu minta ditarik'] },
  },
  {
    keywords: ['gear', 'clunk', 'số', 'giật', 'gigi', 'kopling'],
    en: { summary: 'Gearbox clutch slipping', emergency_steps: ['Wait 2 sec in neutral, then shift slowly', 'Run at low speed only', 'Check gearbox oil level and color'] },
    vi: { summary: 'Ly hợp hộp số bị trượt', emergency_steps: ['Dừng ở số 0 hai giây rồi vào số từ từ', 'Chỉ chạy tốc độ thấp', 'Kiểm tra mức và màu dầu hộp số'] },
    id: { summary: 'Kopling gearbox selip', emergency_steps: ['Tunggu 2 detik di netral, lalu pindah pelan', 'Jalan pelan saja', 'Cek level dan warna oli gearbox'] },
  },
  {
    keywords: ['shaft', 'leak', 'trục', 'rò', 'poros', 'bocor'],
    en: { summary: 'Stern gland packing worn · too much leaking', emergency_steps: ['Tighten gland nut half a turn only', 'Check bilge pump is running', 'If water keeps rising, return slowly / call 122'] },
    vi: { summary: 'Tết chèn trục bị mòn · rò nước nhiều', emergency_steps: ['Chỉ siết ốc hộp kín nửa vòng', 'Kiểm tra bơm la canh đang chạy', 'Nước vẫn tăng thì chạy chậm về / gọi 122'] },
    id: { summary: 'Paking poros aus · bocor terlalu banyak', emergency_steps: ['Kencangkan mur paking setengah putaran saja', 'Cek pompa bilga menyala', 'Air terus naik: pulang pelan / hubungi 122'] },
  },
]

// 키워드로 가장 가까운 샘플 결과 고르기 (못 찾으면 첫 번째)
// lang: 선원 언어 (ko 외) → crew 필드에 번역 결과 · symptom_ko 에 한국어 증상
export function mockAnalyze(text, image, lang = 'ko') {
  const t = text || ''
  const low = t.toLowerCase()
  const idx = Math.max(
    0,
    SAMPLES.findIndex((s) => t.includes(s.text)) >= 0
      ? SAMPLES.findIndex((s) => t.includes(s.text))
      : SAMPLES.findIndex((s, i) => s.keywords.some((k) => t.includes(k)) || MOCK_TR[i].keywords.some((k) => low.includes(k))),
  )
  const hit = SAMPLES[idx]
  const r = { ...hit.mock, mock: true }
  if (image) r.visual_finding = '(샘플) 펌프 하단 물기·녹 흔적, 벨트 장력 정상'
  if (lang !== 'ko' && MOCK_TR[idx][lang]) {
    r.crew_lang = lang
    r.crew = { ...MOCK_TR[idx][lang], action: '' }
    r.symptom_ko = hit.text
  }
  return new Promise((res) => setTimeout(() => res(r), 600))
}
