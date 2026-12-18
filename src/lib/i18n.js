// 선주 화면 다국어 (외국인 선원도 조작 가능)
// 한국어 · English · Tiếng Việt · Bahasa Indonesia
// 선원 언어로 입력·조작 → 결과는 선원 언어 + 한국어(선장·정비소 확인용) 동시 표시
// 번역 초안 (AI 번역) · 원어민 검수 전

export const LANGS = [
  { code: 'ko', label: '한국어', flag: '🇰🇷', speech: 'ko-KR', name: '한국어' },
  { code: 'en', label: 'English', flag: '🇺🇸', speech: 'en-US', name: '영어' },
  { code: 'vi', label: 'Tiếng Việt', flag: '🇻🇳', speech: 'vi-VN', name: '베트남어' },
  { code: 'id', label: 'Indonesia', flag: '🇮🇩', speech: 'id-ID', name: '인도네시아어' },
]
export const langByCode = (c) => LANGS.find((l) => l.code === c) ?? LANGS[0]

const LANG_KEY = 'owner-lang'
export const loadLang = () => {
  try {
    return langByCode(localStorage.getItem(LANG_KEY)).code
  } catch {
    return 'ko'
  }
}
export const saveLang = (c) => {
  try {
    localStorage.setItem(LANG_KEY, c)
  } catch {
    /* 저장 실패 무시 */
  }
}

const KO = {
  langPick: '언어',
  steps: ['증상 입력', '원인 추정', '긴급 조치', '견적 요청'],
  ask: '어디가 이상한가요?',
  pick: '증상 선택',
  pickDone: '선택 완료',
  remove: '빼기',
  mic: '말로 입력',
  listening: '듣는 중 · 탭하면 멈춤',
  photo: '사진 첨부',
  photoBusy: '사진 줄이는 중…',
  photoOne: '사진 1장 첨부됨',
  placeholder: '더 할 말 있으면 말하기 또는 입력',
  run: '진단하기',
  busy: '분석 중…',
  cause: '원인 추정',
  risk: '위험도',
  sev: { low: '낮음', medium: '보통', high: '높음' },
  now: '지금 바로 할 일',
  photoFinding: '사진 판독',
  shopAction: '정비소 조치',
  where: '이 부품 위치',
  engineRoom: '기관실',
  wholeShip: '선박 전체',
  otherPart: '다른 부품 보기 (전문가용)',
  quote: '정비소 견적 요청',
  quoteHint: '증상 · 사진 · 필요 부품을 정비소로 전송 → 견적 · 연락',
  sending: '보내는 중…',
  noShop: '정비소 연결 안 됨',
  sentNew: '정비소에 보냄 · 견적 기다리는 중',
  sentAccepted: '정비소 접수 완료 · 견적 연락 예정',
  sentDone: '수리 완료',
  pending: '요청 보관 중 · 인터넷 연결되면 자동 전송',
  forCaptain: '선장 확인용',
  lastDone: (n) => `이 부품 마지막 정비 · ${n}일 전`,
  // 교체·점검 알림
  maint: '점검·교체 알림',
  maintAll: '전체 보기',
  maintFold: '접기',
  maintDone: '완료',
  maintDoneToast: '완료 기록 · 다음 일정 갱신',
  dday: (n) => (n === 0 ? 'D-day' : n > 0 ? `D-${n}` : `${-n}일 지남`),
  every: (d) => (d % 30 === 0 ? `${d / 30}개월마다` : `${d}일마다`),
  theme: { light: '☀️ 밝게', dark: '🌙 어둡게' },
}

const EN = {
  langPick: 'Language',
  steps: ['Symptom', 'Cause', 'First aid', 'Get quote'],
  ask: "What's wrong?",
  pick: 'Pick symptoms',
  pickDone: 'Done',
  remove: 'remove',
  mic: 'Speak',
  listening: 'Listening · tap to stop',
  photo: 'Add photo',
  photoBusy: 'Resizing photo…',
  photoOne: '1 photo attached',
  placeholder: 'Say or type more details',
  run: 'Check now',
  busy: 'Checking…',
  cause: 'Likely cause',
  risk: 'Risk',
  sev: { low: 'Low', medium: 'Medium', high: 'High' },
  now: 'Do this now',
  photoFinding: 'Photo check',
  shopAction: 'Repair shop work',
  where: 'Where is this part',
  engineRoom: 'Engine room',
  wholeShip: 'Whole boat',
  otherPart: 'Other parts (expert)',
  quote: 'Ask repair shop for a quote',
  quoteHint: 'Sends symptom, photo and parts list to the shop',
  sending: 'Sending…',
  noShop: 'Shop not connected',
  sentNew: 'Sent · waiting for quote',
  sentAccepted: 'Shop accepted · will call you',
  sentDone: 'Repair done',
  pending: 'Saved · sends when online',
  forCaptain: 'For captain',
  lastDone: (n) => `Last serviced ${n} days ago`,
  maint: 'Service reminders',
  maintAll: 'Show all',
  maintFold: 'Hide',
  maintDone: 'Done',
  maintDoneToast: 'Recorded · next date updated',
  dday: (n) => (n === 0 ? 'Today' : n > 0 ? `D-${n}` : `${-n}d late`),
  every: (d) => (d % 30 === 0 ? `every ${d / 30} mo` : `every ${d} d`),
  theme: { light: '☀️ Light', dark: '🌙 Dark' },
}

const VI = {
  langPick: 'Ngôn ngữ',
  steps: ['Triệu chứng', 'Nguyên nhân', 'Xử lý gấp', 'Báo giá'],
  ask: 'Máy bị gì?',
  pick: 'Chọn triệu chứng',
  pickDone: 'Xong',
  remove: 'bỏ',
  mic: 'Nói',
  listening: 'Đang nghe · chạm để dừng',
  photo: 'Thêm ảnh',
  photoBusy: 'Đang thu nhỏ ảnh…',
  photoOne: 'Đã thêm 1 ảnh',
  placeholder: 'Nói hoặc nhập thêm',
  run: 'Kiểm tra',
  busy: 'Đang phân tích…',
  cause: 'Nguyên nhân có thể',
  risk: 'Mức nguy hiểm',
  sev: { low: 'Thấp', medium: 'Vừa', high: 'Cao' },
  now: 'Làm ngay',
  photoFinding: 'Kết quả ảnh',
  shopAction: 'Việc của xưởng sửa',
  where: 'Vị trí bộ phận',
  engineRoom: 'Buồng máy',
  wholeShip: 'Cả tàu',
  otherPart: 'Bộ phận khác (chuyên gia)',
  quote: 'Gửi xưởng sửa báo giá',
  quoteHint: 'Gửi triệu chứng, ảnh, phụ tùng cần thay cho xưởng',
  sending: 'Đang gửi…',
  noShop: 'Chưa kết nối xưởng',
  sentNew: 'Đã gửi · chờ báo giá',
  sentAccepted: 'Xưởng đã nhận · sẽ liên lạc',
  sentDone: 'Đã sửa xong',
  pending: 'Đã lưu · tự gửi khi có mạng',
  forCaptain: 'Cho thuyền trưởng',
  lastDone: (n) => `Bảo dưỡng lần cuối ${n} ngày trước`,
  maint: 'Nhắc bảo dưỡng',
  maintAll: 'Xem tất cả',
  maintFold: 'Thu gọn',
  maintDone: 'Xong',
  maintDoneToast: 'Đã ghi · cập nhật lịch',
  dday: (n) => (n === 0 ? 'Hôm nay' : n > 0 ? `D-${n}` : `Trễ ${-n}`),
  every: (d) => (d % 30 === 0 ? `${d / 30} tháng/lần` : `${d} ngày/lần`),
  theme: { light: '☀️ Sáng', dark: '🌙 Tối' },
}

const ID = {
  langPick: 'Bahasa',
  steps: ['Gejala', 'Penyebab', 'Darurat', 'Minta harga'],
  ask: 'Apa masalahnya?',
  pick: 'Pilih gejala',
  pickDone: 'Selesai',
  remove: 'hapus',
  mic: 'Bicara',
  listening: 'Mendengarkan · ketuk untuk berhenti',
  photo: 'Tambah foto',
  photoBusy: 'Mengecilkan foto…',
  photoOne: '1 foto terlampir',
  placeholder: 'Bicara atau ketik detail lain',
  run: 'Periksa',
  busy: 'Menganalisis…',
  cause: 'Kemungkinan penyebab',
  risk: 'Bahaya',
  sev: { low: 'Rendah', medium: 'Sedang', high: 'Tinggi' },
  now: 'Lakukan sekarang',
  photoFinding: 'Hasil foto',
  shopAction: 'Pekerjaan bengkel',
  where: 'Lokasi komponen',
  engineRoom: 'Ruang mesin',
  wholeShip: 'Seluruh kapal',
  otherPart: 'Komponen lain (ahli)',
  quote: 'Minta harga ke bengkel',
  quoteHint: 'Kirim gejala, foto, dan daftar suku cadang ke bengkel',
  sending: 'Mengirim…',
  noShop: 'Bengkel belum terhubung',
  sentNew: 'Terkirim · menunggu harga',
  sentAccepted: 'Bengkel menerima · akan menghubungi',
  sentDone: 'Perbaikan selesai',
  pending: 'Disimpan · terkirim saat online',
  forCaptain: 'Untuk kapten',
  lastDone: (n) => `Servis terakhir ${n} hari lalu`,
  maint: 'Pengingat servis',
  maintAll: 'Lihat semua',
  maintFold: 'Tutup',
  maintDone: 'Selesai',
  maintDoneToast: 'Dicatat · jadwal diperbarui',
  dday: (n) => (n === 0 ? 'Hari ini' : n > 0 ? `D-${n}` : `Telat ${-n}`),
  every: (d) => (d % 30 === 0 ? `tiap ${d / 30} bln` : `tiap ${d} hari`),
  theme: { light: '☀️ Terang', dark: '🌙 Gelap' },
}

const DICT = { ko: KO, en: EN, vi: VI, id: ID }
export const dict = (code) => DICT[code] ?? KO
export const KO_DICT = KO

// 증상 선택 목록 이름 (samples.js 순서와 같음)
export const SAMPLE_LABELS = {
  en: ['No water coming out', 'Black smoke', 'Water in the bilge', "Engine won't start", 'Gear clunks', 'Shaft is leaking'],
  vi: ['Không ra nước', 'Khói đen', 'Nước ngập đáy', 'Không nổ máy', 'Số bị giật', 'Trục bị rò nước'],
  id: ['Air tidak keluar', 'Asap hitam', 'Air masuk lambung', 'Mesin tidak hidup', 'Gigi menghentak', 'Poros bocor'],
}

// 부품 이름 (parts.js label 의 번역)
export const PART_LABELS = {
  part_sea_strainer: { en: 'Sea strainer', vi: 'Lọc nước biển', id: 'Saringan air laut' },
  part_water_pump: { en: 'Water pump', vi: 'Bơm nước làm mát', id: 'Pompa air pendingin' },
  part_heat_exchanger: { en: 'Heat exchanger', vi: 'Bộ trao đổi nhiệt', id: 'Penukar panas' },
  part_fuel_filter: { en: 'Fuel filter', vi: 'Lọc nhiên liệu', id: 'Filter bahan bakar' },
  part_fuel_injector: { en: 'Fuel injector', vi: 'Kim phun nhiên liệu', id: 'Injektor bahan bakar' },
  part_oil_filter: { en: 'Oil filter', vi: 'Lọc dầu nhớt', id: 'Filter oli' },
  part_alternator_belt: { en: 'Alternator belt', vi: 'Dây curoa máy phát', id: 'Sabuk alternator' },
  part_starter_motor: { en: 'Starter motor', vi: 'Mô tơ đề', id: 'Motor starter' },
  part_battery: { en: 'Battery', vi: 'Ắc quy', id: 'Aki' },
  part_turbocharger: { en: 'Turbocharger', vi: 'Tăng áp (turbo)', id: 'Turbocharger' },
  part_exhaust_elbow: { en: 'Exhaust elbow', vi: 'Cút xả', id: 'Siku knalpot' },
  part_gearbox: { en: 'Gearbox (clutch)', vi: 'Hộp số (ly hợp)', id: 'Gearbox (kopling)' },
  part_stern_gland: { en: 'Stern gland', vi: 'Hộp kín trục', id: 'Paking poros buritan' },
  part_bilge_pump: { en: 'Bilge pump', vi: 'Bơm la canh', id: 'Pompa bilga' },
}
export const partLabel = (part, code) => (code !== 'ko' && PART_LABELS[part?.id]?.[code]) || part?.label
