import { useEffect, useRef, useState } from 'react'
import { Link, navigate } from '../lib/router'
import { VESSELS } from '../lib/vessels'

// QR 스캔 (/scan) · 선박 QR → 선주 화면 /v/{코드}
// 휴대폰 기본 카메라로 찍어도 바로 열림 (QR = 주소). 이 화면은 앱 안 스캔 · 코드 직접 입력용
// 스캔: BarcodeDetector (Android Chrome 등) · 미지원 기기 = 코드 입력 안내
const hasDetector = typeof window !== 'undefined' && 'BarcodeDetector' in window
const hasCamera = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

// QR 내용 → 선박 코드 (배탈 주소 /v/{코드} 또는 코드만)
export function codeFromQr(text) {
  const s = String(text || '').trim()
  const m = s.match(/\/v\/([A-Za-z0-9_-]{2,20})(?:[/?#]|$)/)
  if (m) return m[1].toUpperCase()
  if (/^[A-Za-z0-9_-]{2,20}$/.test(s)) return s.toUpperCase()
  return null
}

export default function ScanView() {
  const video = useRef(null)
  const [state, setState] = useState(hasDetector && hasCamera ? 'idle' : 'nodetect') // idle · on · denied · nodetect · bad
  const [code, setCode] = useState('')
  const [raw, setRaw] = useState('')

  useEffect(() => {
    if (state !== 'on') return
    let stream
    let timer
    let alive = true
    const det = new window.BarcodeDetector({ formats: ['qr_code'] })
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then((s) => {
        stream = s
        if (!alive) return s.getTracks().forEach((t) => t.stop())
        video.current.srcObject = s
        video.current.play().catch(() => {})
        const tick = async () => {
          if (!alive) return
          try {
            const hit = (await det.detect(video.current))[0]
            if (hit) {
              const c = codeFromQr(hit.rawValue)
              if (c) return navigate('/v/' + c)
              setRaw(hit.rawValue)
              setState('bad')
              return
            }
          } catch {
            /* 프레임 준비 전 */
          }
          timer = setTimeout(tick, 250)
        }
        tick()
      })
      .catch(() => alive && setState('denied'))
    return () => {
      alive = false
      clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [state])

  const go = (e) => {
    e.preventDefault()
    const c = codeFromQr(code)
    if (c) navigate('/v/' + c)
  }

  return (
    <div className="vt landing scan">
      <header className="sc-head">
        <Link to="/" className="sc-back">
          ‹ 처음으로
        </Link>
        <h1>QR로 내 배 열기</h1>
        <p>기관실 입구 QR · 휴대폰 기본 카메라로 비춰도 바로 열림</p>
      </header>

      <div className="sc-cam">
        {state === 'on' ? (
          <>
            <video ref={video} playsInline muted />
            <i className="sc-frame" />
          </>
        ) : (
          <div className="sc-ph">
            {state === 'idle' && (
              <button className="o-cta" onClick={() => setState('on')}>
                📷 카메라로 QR 스캔
              </button>
            )}
            {state === 'denied' && (
              <>
                <b>카메라 권한 꺼짐</b>
                <small>주소창 왼쪽 🔒 → 카메라 → 허용 후 다시</small>
                <button className="o-ghost" onClick={() => setState('on')}>
                  다시 시도
                </button>
              </>
            )}
            {state === 'nodetect' && (
              <>
                <b>이 브라우저는 앱 안 스캔 미지원</b>
                <small>휴대폰 기본 카메라 앱으로 QR 비추기 → 알림 눌러 열기</small>
              </>
            )}
            {state === 'bad' && (
              <>
                <b>배탈 QR 아님</b>
                <small>{raw.slice(0, 80)}</small>
                <button className="o-ghost" onClick={() => setState('on')}>
                  다시 스캔
                </button>
              </>
            )}
          </div>
        )}
      </div>

      <form className="sc-form" onSubmit={go}>
        <label>
          선박 코드 직접 입력
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="예: HL001" autoCapitalize="characters" />
        </label>
        <button className="o-cta" disabled={!codeFromQr(code)}>
          열기
        </button>
      </form>
      <p className="sc-demo">
        데모 선박 ·{' '}
        {VESSELS.map((v, i) => (
          <span key={v.code}>
            {i > 0 && ' · '}
            <Link to={'/v/' + v.code}>
              {v.name} {v.code}
            </Link>
          </span>
        ))}
      </p>
    </div>
  )
}
