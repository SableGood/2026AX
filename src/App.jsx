import { useEffect } from 'react'
import OwnerView from './views/OwnerView'
import ShopView from './views/ShopView'
import SetupView from './views/SetupView'
import InspectView from './views/InspectView'
import Landing from './views/Landing'
import { useRoute } from './lib/router'
import { dict, loadLang } from './lib/i18n'
import { vesselByCode } from './lib/vessels'

// 화면 = 주소 (로그인 · 역할 선택 없음). 목록: src/lib/router.jsx
export default function App() {
  const path = useRoute()
  const m = path.match(/^\/v\/([^/]+)/)
  const vessel = m ? vesselByCode(decodeURIComponent(m[1])) : null
  const light = path !== '/setup'

  useEffect(() => {
    document.documentElement.style.colorScheme = light ? 'light' : 'dark'
    document.title = vessel ? `${vessel.name} · 배탈` : '배탈(Vetal)'
  }, [light, vessel])

  if (m)
    return vessel ? (
      <OwnerView key={vessel.code} vessel={vessel} />
    ) : (
      <div className="vt landing">
        <p className="ld-404">🚢 {dict(loadLang()).vesselUnknown} · {m[1]}</p>
      </div>
    )
  if (path === '/shop') return <ShopView />
  if (path === '/inspect') return <InspectView />
  if (path === '/setup') return <SetupView />
  return <Landing />
}
