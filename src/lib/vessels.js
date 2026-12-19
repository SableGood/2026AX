// 선박 목록 (대회 데모용 더미) · 선주 화면 주소 = /v/{code}
// NFC 태그 · 점검원 링크 · 북마크 모두 이 주소로 바로 진입 (로그인 · 역할 선택 없음)
// shift: 점검 기록 더미 생성 시 '마지막 정비'를 며칠 더 앞당길지 (선박마다 상태가 다르게 보이도록)
export const VESSELS = [
  { code: 'HL001', name: '한림호', ton: 4.9, owner: '김OO', port: '한림항', shift: 0 },
  { code: 'SG002', name: '서귀호', ton: 7.9, owner: '박OO', port: '서귀포항', shift: -10 },
  { code: 'AW003', name: '애월호', ton: 2.5, owner: '이OO', port: '애월항', shift: -15 },
]
export const DEMO_CODE = 'HL001'
export const vesselByCode = (code) => VESSELS.find((v) => v.code.toLowerCase() === String(code || '').toLowerCase()) ?? null
export const vesselUrl = (code) => `${location.origin}/v/${code}`
