import { useEffect, useState } from 'react'
import { useOnline } from '../hooks/useOnline'

// 프로토타입용 화면 전환 탭 (모든 화면 맨 위). 순서: 선주 · 점검원 · 정비소
const TABS = [
  { hash: '#/', label: '선주' },
  { hash: '#/setup', label: '점검원' },
  { hash: '#/shop', label: '정비소' },
]

export default function ViewTabs() {
  const [hash, setHash] = useState(location.hash || '#/')
  useEffect(() => {
    const on = () => setHash(location.hash || '#/')
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  const cur = hash === '#' ? '#/' : hash
  const online = useOnline()
  return (
    <>
      <nav className="view-tabs" aria-label="화면 전환 (프로토타입)">
        {TABS.map((t) => (
          <a key={t.hash} href={t.hash} className={cur === t.hash ? 'on' : ''} aria-current={cur === t.hash ? 'page' : undefined}>
            {t.label}
          </a>
        ))}
      </nav>
      {!online && (
        <div className="offline-bar" role="status">
          📵 오프라인 · 저장된 화면으로 동작 · 의뢰는 연결되면 자동 전송
        </div>
      )}
    </>
  )
}
