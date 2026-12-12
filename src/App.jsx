import { useEffect, useState } from 'react'
import OwnerView from './views/OwnerView'
import ShopView from './views/ShopView'
import SetupView from './views/SetupView'

// 화면 구분 (주소 # 뒤)
//   #/       선주 모바일 뷰 (밝은 고대비 기본, 다크 전환)
//   #/shop   정비소 PC 뷰 (다크, 의뢰 실시간 수신)
//   #/setup  점검원 초기 설정 뷰 (다크, 원본 JSON · 빌지 펌프 위치)
function useHash() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const on = () => setHash(location.hash)
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return hash
}

const THEME_KEY = 'owner-theme'

export default function App() {
  const hash = useHash()
  const [dark, setDark] = useState(() => localStorage.getItem(THEME_KEY) === 'dark')

  function toggleTheme() {
    setDark((v) => {
      localStorage.setItem(THEME_KEY, v ? 'light' : 'dark')
      return !v
    })
  }

  const route = hash.replace(/^#\/?/, '')
  const light = route === '' && !dark
  useEffect(() => {
    document.documentElement.style.colorScheme = light ? 'light' : 'dark'
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#ffffff' : '#141b25')
  }, [light])

  if (route === 'shop') return <ShopView />
  if (route === 'setup') return <SetupView />
  return <OwnerView dark={dark} toggleTheme={toggleTheme} />
}
