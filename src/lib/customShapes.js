// AI 생성 부품 형태 저장소 (선박별 · 부품별 프리미티브 JSON)
// 이 기기 localStorage + 같은 브라우저의 다른 탭에도 바로 반영 (storage 이벤트)
import { useMemo, useSyncExternalStore } from 'react'
import { shapeFromPrims } from '../three/partShapes'

const KEY = 'shape3d:v1'
const EVT = 'shape3d-change'
const norm = (code) => String(code || '').toUpperCase()

let raw = null
const read = () => {
  if (raw === null) raw = localStorage.getItem(KEY) ?? '{}'
  return raw
}
const all = () => {
  try {
    return JSON.parse(read())
  } catch {
    return {}
  }
}
function write(obj) {
  raw = JSON.stringify(obj)
  localStorage.setItem(KEY, raw)
  window.dispatchEvent(new Event(EVT))
}

export function saveShape(code, id, shape) {
  const o = all()
  o[norm(code)] = { ...(o[norm(code)] ?? {}), [id]: { ...shape, at: new Date().toISOString() } }
  write(o)
}
export function removeShape(code, id) {
  const o = all()
  if (!o[norm(code)]) return
  delete o[norm(code)][id]
  write(o)
}
export const shapesOf = (code) => all()[norm(code)] ?? {}

function subscribe(cb) {
  const onStorage = (e) => {
    if (e.key && e.key !== KEY) return
    raw = null
    cb()
  }
  window.addEventListener(EVT, cb)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(EVT, cb)
    window.removeEventListener('storage', onStorage)
  }
}

// 선박 코드 → { part_id: 저장된 형태 } (원문 JSON)
export function useSavedShapes(code) {
  const snap = useSyncExternalStore(subscribe, read)
  return useMemo(() => {
    try {
      return code ? (JSON.parse(snap)[norm(code)] ?? {}) : {}
    } catch {
      return {}
    }
  }, [snap, code])
}

// 저장된 형태 + 미리보기(override) → { part_id: BufferGeometry }. 만들기 실패한 부품은 기본 형태 유지
export function useCustomGeometries(code, override) {
  const saved = useSavedShapes(code)
  return useMemo(() => {
    const src = { ...saved, ...(override ?? {}) }
    const out = {}
    for (const [id, s] of Object.entries(src)) {
      try {
        if (s?.primitives?.length) out[id] = shapeFromPrims(s.primitives, id)
      } catch (e) {
        console.warn('AI 형태 적용 실패 → 기본 형태', id, e)
      }
    }
    return out
  }, [saved, override])
}
