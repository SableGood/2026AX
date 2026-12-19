import { useEffect } from 'react'
import OwnerView from './views/OwnerView'
import ShopView from './views/ShopView'
import SetupView from './views/SetupView'
import RegisterView from './views/RegisterView'
import Landing from './views/Landing'
import ScanView from './views/ScanView'
import { useRoute } from './lib/router'
import { dict, loadLang } from './lib/i18n'
import { vesselByCode } from './lib/vessels'
import { toVessel, useVesselData } from './lib/fleet'

// 화면 = 주소 (로그인 · 역할 선택 없음). 목록: src/lib/router.jsx
export default function App() {
  const path = useRoute()
  const m = path.match(/^\/v\/([^/]+)/)
  const vessel = m ? vesselByCode(decodeURIComponent(m[1])) : null
  const light = path !== '/setup'

  useEffect(() => {
    if (path === '/inspect') history.replaceState(null, '', '/register')
  }, [path])

  useEffect(() => {
    document.documentElement.style.colorScheme = light ? 'light' : 'dark'
    document.title = vessel ? `${vessel.name} · 배탈` : '배탈(Vetal)'
  }, [light, vessel])

  if (m) return <OwnerRoute key={m[1].toUpperCase()} code={decodeURIComponent(m[1])} local={vessel} />
  if (path === '/shop') return <ShopView />
  if (path === '/register' || path === '/inspect') return <RegisterView />
  if (path === '/scan') return <ScanView />
  if (path === '/setup') return <SetupView />
  return <Landing />
}

// 선주 화면 · 선박 정보: DB 등록 정보 우선 (없으면 앱 기본 더미 3척)
function OwnerRoute({ code, local }) {
  const vd = useVesselData(code)
  const vessel = vd.data?.vessel ? toVessel(vd.data.vessel) : local
  if (!vessel)
    return (
      <div className="vt landing">
        <p className="ld-404">{vd.state === 'loading' ? '⏳ 선박 정보 불러오는 중…' : `🚢 ${dict(loadLang()).vesselUnknown} · ${code}`}</p>
        {vd.state !== 'loading' && (
          <p className="ld-404-links">
            <a href="/scan">QR 다시 스캔</a> · <a href="/">처음 화면</a>
          </p>
        )}
      </div>
    )
  return <OwnerView key={vessel.code} vessel={vessel} vesselData={vd} />
}
