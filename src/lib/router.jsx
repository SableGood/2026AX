import { useEffect, useState } from 'react'

// 주소(path) 기반 화면 분리 · 예전 # 주소(#/shop 등)도 그대로 열림
//   /            서비스 소개 (발표 · 시연 시작점)
//   /v/{선박코드}  선주 (NFC 태그 · 등록 시 받은 링크 · 북마크)
//   /scan        QR 스캔 · 선박 코드 입력 → /v/{코드}
//   /shop        정비소 PC
//   /register    선박 정보 등록 (KOMSA · 정비소 입력 · QR · NFC 발급 · 정기점검 기록) · 예전 /inspect → 이동
//   /setup       개발용 (AI 원본 JSON · 부품 위치)
function current() {
  const h = location.hash.replace(/^#\/?/, '')
  if (h) return '/' + h
  return location.pathname.replace(/\/+$/, '') || '/'
}

export function useRoute() {
  const [path, setPath] = useState(current)
  useEffect(() => {
    // 예전 # 주소 → path 주소로 교체
    if (location.hash.startsWith('#/')) history.replaceState(null, '', current())
    const on = () => setPath(current())
    window.addEventListener('popstate', on)
    window.addEventListener('hashchange', on)
    return () => {
      window.removeEventListener('popstate', on)
      window.removeEventListener('hashchange', on)
    }
  }, [])
  return path
}

export function navigate(path) {
  history.pushState(null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

// <a> 대신: 새로고침 없이 화면 전환
export function Link({ to, children, ...rest }) {
  return (
    <a
      href={to}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey) return
        e.preventDefault()
        navigate(to)
      }}
      {...rest}
    >
      {children}
    </a>
  )
}
