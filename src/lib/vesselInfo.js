// 정비소 선박 등록 정보 (엔진 · 연락처 · 부품 · 동의) · 데모: 정비소 PC localStorage 'vessel-info:{선박코드}'
const keyOf = (code) => 'vessel-info:' + code

export function loadVesselInfo(code) {
  try {
    return JSON.parse(localStorage.getItem(keyOf(code))) ?? {}
  } catch {
    return {}
  }
}

export function saveVesselInfo(code, info) {
  try {
    localStorage.setItem(keyOf(code), JSON.stringify(info))
  } catch {
    /* 저장 실패 무시 */
  }
}
