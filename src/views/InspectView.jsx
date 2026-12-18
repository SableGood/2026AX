import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import TopNav from '../components/TopNav'
import { Link } from '../lib/router'
import { VESSELS, vesselUrl } from '../lib/vessels'
import { lastInspection, markInspected } from '../lib/maintenance'
import { LIGHT_COLOR, vesselStatus } from '../lib/status'
import { loadLast } from '../lib/offline'
import { dict } from '../lib/i18n'

const t = dict('ko')
const canNfc = typeof window !== 'undefined' && 'NDEFReader' in window

// 점검원 (/inspect): 선박별 상태 · 정기점검 기록 · 선주용 링크 · QR · NFC 태그 발급
export default function InspectView() {
  const [code, setCode] = useState(VESSELS[0].code)
  const [qr, setQr] = useState(null)
  const [msg, setMsg] = useState(null)
  const [tick, setTick] = useState(0)
  const v = VESSELS.find((x) => x.code === code)
  const url = vesselUrl(code)

  useEffect(() => {
    QRCode.toDataURL(url, { width: 360, margin: 1, color: { dark: '#0b2530', light: '#ffffff' } }).then(setQr)
  }, [url])

  function flash(m) {
    setMsg(m)
    setTimeout(() => setMsg((cur) => (cur === m ? null : cur)), 3000)
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      flash('🔗 링크 복사됨 · 문자 · 카톡으로 선주에게 전송')
    } catch {
      flash(url)
    }
  }

  async function share() {
    if (navigator.share) await navigator.share({ title: `배탈 · ${v.name}`, text: `${v.name} 기관실 상태 확인`, url }).catch(() => {})
    else copy()
  }

  async function writeNfc() {
    try {
      // Android Chrome 전용 (Web NFC)
      const nfc = new window.NDEFReader()
      flash('📡 태그를 폰 뒷면에 대기…')
      await nfc.write({ records: [{ recordType: 'url', data: url }] })
      flash('✅ NFC 태그 기록 완료 · 기관실 벽에 부착')
    } catch (e) {
      flash('NFC 기록 실패 · ' + e.message)
    }
  }

  function inspect() {
    markInspected(code)
    setTick((n) => n + 1)
    flash(`✅ ${v.name} 정기점검 기록 · 점검 주기 초기화`)
  }

  void tick
  return (
    <div className="vt staff inspect">
      <TopNav title="점검원" />
      <main className="ins">
        <ul className="ins-list">
          {VESSELS.map((x) => {
            const st = vesselStatus(x.code, loadLast(x.code))
            return (
              <li key={x.code}>
                <button className={x.code === code ? 'on' : ''} onClick={() => setCode(x.code)}>
                  <i style={{ background: LIGHT_COLOR[st.level] }} />
                  <b>{x.name}</b>
                  <small>
                    {x.ton}t · {x.port} · {t.status[st.level]}
                  </small>
                </button>
              </li>
            )
          })}
        </ul>

        <section className="ins-card">
          <h2>
            {v.name} <small>선주 {v.owner}</small>
          </h2>
          <div className="ins-qr">
            {qr && <img src={qr} alt={`${v.name} QR`} />}
            <div className="ins-url">
              <Link to={'/v/' + code}>{url.replace(/^https?:\/\//, '')}</Link>
              <small>NFC 태그 · QR 스티커 · 문자 링크 모두 같은 주소 · 로그인 없음</small>
            </div>
          </div>
          <div className="ins-btns">
            <button onClick={share}>💬 보내기</button>
            <button onClick={copy}>🔗 복사</button>
            <button onClick={writeNfc} disabled={!canNfc} title={canNfc ? '' : 'Android Chrome 에서 가능'}>
              📡 NFC
            </button>
          </div>
          <button className="ins-main" onClick={inspect}>
            ✅ 정기점검 완료 기록
          </button>
          {lastInspection(code) && (
            <p className="note">최근 정기점검 · {new Date(lastInspection(code)).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
          )}
          {msg && <p className="ins-msg">{msg}</p>}
          {!canNfc && <p className="note">NFC 태그 쓰기: Android Chrome 전용</p>}
        </section>
        <Link to="/setup" className="ins-dev">
          AI 진단 테스트 (개발용) ›
        </Link>
      </main>
    </div>
  )
}
