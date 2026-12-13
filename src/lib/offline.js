// 오프라인 보관 (기기 localStorage)
//  - 마지막 진단 결과: 통신이 끊겨도 다시 열람
//  - 보내지 못한 정비소 의뢰: 연결되면 자동 전송
const LAST_KEY = 'last-diagnosis'
const PENDING_KEY = 'pending-request'

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    return null
  }
}

function write(key, value) {
  try {
    if (value == null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // 저장 공간 부족 등: 사진 빼고 다시 시도
    if (value?.thumb) write(key, { ...value, thumb: null })
  }
}

// { result, symptom, at, req? }
export const loadLast = () => read(LAST_KEY)
export const saveLast = (v) => write(LAST_KEY, v)

// { vessel, symptom, result, thumb, at }
export const loadPending = () => read(PENDING_KEY)
export const savePending = (v) => write(PENDING_KEY, v)

export function isNetworkError(e) {
  return !navigator.onLine || /fetch|network|Failed to fetch|Load failed/i.test(e?.message || '')
}

export function timeLabel(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}
