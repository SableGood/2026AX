import { useCallback, useEffect, useState } from 'react'

// 현재 위치 (GPS) · 권한 요청 → 위치 · 상태
//  status: idle (아직 요청 안 함) · asking · ok · denied (권한 거부) · unavailable (기기 · 브라우저 미지원) · error
//  pos: { lat, lng, acc(m), at } · 같은 탭 안에서는 다시 묻지 않도록 sessionStorage 저장
const KEY = 'geo-last'
const has = typeof navigator !== 'undefined' && 'geolocation' in navigator && (typeof window === 'undefined' || window.isSecureContext !== false)

function load() {
  try {
    return JSON.parse(sessionStorage.getItem(KEY))
  } catch {
    return null
  }
}

export function useGeo() {
  const [pos, setPos] = useState(load)
  const [status, setStatus] = useState(() => (!has ? 'unavailable' : load() ? 'ok' : 'idle'))

  const request = useCallback(() => {
    if (!has) return setStatus('unavailable')
    setStatus('asking')
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const v = { lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5), acc: Math.round(p.coords.accuracy), at: new Date().toISOString() }
        try {
          sessionStorage.setItem(KEY, JSON.stringify(v))
        } catch {
          /* 무시 */
        }
        setPos(v)
        setStatus('ok')
      },
      (e) => setStatus(e.code === 1 ? 'denied' : e.code === 2 ? 'unavailable' : 'error'),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    )
  }, [])

  // 이미 허용된 기기 → 바로 위치 확인 · 이미 거부된 기기 → 안내 표시
  useEffect(() => {
    if (!has || pos || !navigator.permissions?.query) return
    let alive = true
    navigator.permissions
      .query({ name: 'geolocation' })
      .then((r) => {
        if (!alive) return
        if (r.state === 'granted') request()
        else if (r.state === 'denied') setStatus('denied')
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [pos, request])

  return { pos, status, request }
}

export const mapLink = (p) => `https://maps.google.com/?q=${p.lat},${p.lng}`
