import { useEffect, useState } from 'react'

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
  return (
    <nav className="view-tabs" aria-label="화면 전환 (프로토타입)">
      {TABS.map((t) => (
        <a key={t.hash} href={t.hash} className={cur === t.hash ? 'on' : ''} aria-current={cur === t.hash ? 'page' : undefined}>
          {t.label}
        </a>
      ))}
    </nav>
  )
}
