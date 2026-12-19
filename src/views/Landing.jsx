import { Link } from '../lib/router'
import { DEMO_CODE, vesselByCode } from '../lib/vessels'
import { Chev, IcClip, IcLight, IcMic, IcNfc, IcTools } from '../components/Icons'

const FEATURES = [
  [IcNfc, '태그 한 번', 'NFC · 링크 · 북마크'],
  [IcLight, '출항 판단', '내 배 상태 신호등'],
  [IcMic, '말로 진단', '응급조치 3단계'],
  [IcTools, '정비소 연결', '견적 실시간 전달'],
]

// 서비스 소개 (/) · 발표 · 시연 시작점. 실제 선주는 NFC · 링크 · 북마크로 /v/{선박코드} 바로 진입
export default function Landing() {
  const demo = vesselByCode(DEMO_CODE)
  return (
    <div className="vt landing">
      <header className="ld-hero">
        <img src="/vetali.webp" alt="배탈이" className="ld-mascot" />
        <h1>
          배탈 <span>Vetal</span>
        </h1>
        <p>소형 선박 기관실 주치의</p>
      </header>

      <ul className="ld-flow">
        {FEATURES.map(([Ic, b, s]) => (
          <li key={b}>
            <Ic className="ld-ic" aria-hidden="true" />
            <b>{b}</b>
            <small>{s}</small>
          </li>
        ))}
      </ul>

      <nav className="ld-links">
        <Link to={'/v/' + demo.code} className="ld-main">
          <img src="/vetali.webp" alt="" />
          <span>
            <b>선주 화면 · {demo.name}</b>
            <small>/v/{demo.code}</small>
          </span>
          <Chev size={30} />
        </Link>
        <Link to="/scan" className="ld-scan">
          <span aria-hidden="true">▦</span> QR 스캔 · 선박 코드로 열기
        </Link>
        <small className="ld-sub-h">기관 · 정비소용</small>
        <div className="ld-sub">
          <Link to="/register">
            <IcClip className="ld-sic" aria-hidden="true" />
            <span>
              선박 정보 등록
              <small>KOMSA · 정비소 입력</small>
            </span>
          </Link>
          <Link to="/shop">
            <IcTools className="ld-sic" aria-hidden="true" />
            <span>
              정비소 접수
              <small>견적 · 예약 · 정산</small>
            </span>
          </Link>
        </div>
      </nav>
    </div>
  )
}
