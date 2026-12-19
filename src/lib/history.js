// 선박별 관리 이력 (기기 localStorage 'history:{선박코드}')
// 출항 전 자가점검 · 자가 조치 해결 · 정비소 수리 완료 → 다음 점검 알림 · AI 판단에 다시 활용
// { at, kind: 'precheck' | 'self' | 'shop', title, part_id?, by? }
const keyOf = (code) => 'history:' + (code || 'default')

export function loadHistory(code) {
  try {
    const v = JSON.parse(localStorage.getItem(keyOf(code)))
    if (Array.isArray(v)) return v
  } catch {
    /* 없음 */
  }
  return []
}

export function addHistory(code, entry) {
  const list = [{ at: new Date().toISOString(), ...entry }, ...loadHistory(code)].slice(0, 50)
  try {
    localStorage.setItem(keyOf(code), JSON.stringify(list))
  } catch {
    /* 저장 실패 무시 */
  }
  return list
}
