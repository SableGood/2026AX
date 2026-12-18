import { useEffect, useRef, useState } from 'react'
import Viewer from '../components/Viewer'
import MaintCard from '../components/MaintCard'
import { MOCK_MODE, useDiagnosis } from '../hooks/useDiagnosis'
import { partById, SEVERITY } from '../lib/parts'
import { dict, LANGS, langByCode, loadLang, partLabel, saveLang } from '../lib/i18n'
import { getSchedule, scheduleForPart } from '../lib/maintenance'
import { sendRepairRequest, subscribeRequests, STATUS } from '../lib/requests'
import { makeThumb } from '../lib/image'
import { supabase } from '../lib/supabase'
import { useOnline } from '../hooks/useOnline'
import { isNetworkError, loadLast, loadPending, saveLast, savePending, timeLabel } from '../lib/offline'

const VESSEL = '샘플호' // 대회 전: 더미 선박명

// 선원 언어 + 한국어(선장·정비소 확인용) 함께 표시. ko 가 없으면 한 줄만
function Bi({ main, ko, as: Tag = 'p' }) {
  return (
    <Tag className="bi">
      {main}
      {ko && ko !== main && <small className="ko-sub">🇰🇷 {ko}</small>}
    </Tag>
  )
}

// 선주 모바일 웹 (2화면)
//  1) 홈: 마스코트 배타리 + 마이크 · 카메라 버튼 → Gemini 진단
//  2) 결과: 상단 1/3 3D 부품 위치 · 아래 설명 · 응급 처치 · 정비소 견적 요청
//  헤더: 점검·교체 알림 팝업 · 언어 팝업 · 밝기
export default function OwnerView({ dark, toggleTheme }) {
  const online = useOnline()
  const [lang, setLangState] = useState(loadLang)
  const t = dict(lang)
  function setLang(c) {
    setLangState(c)
    saveLang(c)
    document.documentElement.lang = c
  }
  // 마지막 진단 (기기 저장) · 통신 두절 시에도 다시 열람
  const [last] = useState(loadLast)
  const [savedAt, setSavedAt] = useState(last?.at ?? null)
  const [selectedId, setSelectedId] = useState(last?.result?.part_id ?? 'part_water_pump')
  const [view, setView] = useState('engine')
  // 보낸 의뢰 { id, status } · 연결 대기 { pending: true }
  const [req, setReq] = useState(() => (loadPending() ? { pending: true } : (last?.req ?? null)))
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState(null)
  const [retry, setRetry] = useState(0) // 자동 전송 재시도 횟수
  const restored = last?.result ?? null // 앱을 다시 열었을 때 불러온 결과
  // 화면: home(배타리 + 마이크·카메라) → result(3D 1/3 + 설명 · 응급조치 · 견적 요청)
  const [screen, setScreen] = useState('home')
  const [sheet, setSheet] = useState(null) // 팝업: 'lang' | 'maint'
  const [typing, setTyping] = useState(false) // 글로 쓰기 (음성 미지원·시끄러운 곳)
  const [urgent, setUrgent] = useState(() => getSchedule().filter((m) => m.level !== 'ok').length)

  const d = useDiagnosis(
    (json, text) => {
      setSelectedId(json.part_id)
      setView('engine')
      setReq(null)
      setSendError(null)
      const at = new Date().toISOString()
      setSavedAt(at)
      saveLast({ result: json, symptom: text, at, req: null })
      setScreen('result')
    },
    '',
    last?.result ?? null,
    lang,
  )
  const r = d.result
  const ok = r && !r.error
  const sevOf = (k) => (SEVERITY[k] ? { ...SEVERITY[k], label: t.sev[k] } : null)
  const sev = ok && r.part_id === selectedId ? sevOf(r.severity) : null
  // 선원 언어 결과: 진단할 때 고른 언어와 지금 언어가 같을 때만 (아니면 한국어만)
  const crew = ok && lang !== 'ko' && r.crew_lang === lang ? r.crew : null
  const part = ok ? partById(r.part_id) : null
  const maint = ok ? scheduleForPart(r.part_id) : null
  const pName = (p) => partLabel(p, lang)

  // 마이크를 멈추면 (말한 내용이 있을 때) 바로 진단
  const wasListening = useRef(false)
  const { listening } = d.speech
  useEffect(() => {
    if (wasListening.current && !listening && d.fullText && !d.busy) d.run()
    wasListening.current = listening
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listening])

  function goHome() {
    d.setSymptom('')
    d.setPhoto(null)
    setTyping(false)
    setScreen('home')
  }

  // 의뢰 상태도 마지막 진단과 함께 저장
  useEffect(() => {
    const cur = loadLast()
    if (cur && !req?.pending) saveLast({ ...cur, req })
  }, [req])

  // 연결 대기 중인 의뢰: 인터넷이 돌아오면 자동 전송
  useEffect(() => {
    const p = loadPending()
    if (!online || !p || !supabase) return
    let alive = true
    let timer
    sendRepairRequest(p)
      .then((row) => {
        savePending(null)
        if (alive) setReq({ id: row.id, status: row.status })
      })
      .catch((e) => {
        if (!alive) return
        // 신호 약함: 20초 뒤 재시도
        if (isNetworkError(e)) timer = setTimeout(() => setRetry((n) => n + 1), 20000)
        else setSendError('자동 전송 실패 · ' + e.message)
      })
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [online, retry])

  // 보낸 의뢰의 상태 변화(정비소 접수 등) 실시간 수신
  useEffect(() => {
    if (!req?.id) return
    return subscribeRequests((p) => {
      if (p.new?.status) setReq((cur) => ({ ...cur, status: p.new.status }))
    }, `id=eq.${req.id}`)
  }, [req?.id])

  async function send() {
    setSending(true)
    setSendError(null)
    let payload = null
    try {
      const thumb = d.photo ? await makeThumb(d.photo.dataUrl) : null
      // 선원이 외국어로 입력: 정비소에는 한국어 번역 + 원문
      const raw = d.fullText || last?.symptom
      const symptom = r.symptom_ko && r.crew_lang ? `${r.symptom_ko} (원문 · ${langByCode(r.crew_lang).name}: ${raw})` : raw
      payload = { vessel: VESSEL, symptom, result: r, thumb }
      if (!navigator.onLine) throw new Error('offline')
      const row = await sendRepairRequest(payload)
      setReq({ id: row.id, status: row.status })
    } catch (e) {
      if (payload && isNetworkError(e)) {
        // 통신 두절: 기기에 보관 → 연결되면 자동 전송
        savePending({ ...payload, at: new Date().toISOString() })
        setReq({ pending: true })
      } else setSendError(e.message)
    } finally {
      setSending(false)
    }
  }

  function pick(id) {
    setSelectedId(id)
    setView('engine')
  }

  // 배타리 말풍선: 상태별 문구
  const bubble = d.busy
    ? { main: t.thinking }
    : listening
      ? { main: d.symptom || t.hearing, sub: d.symptom ? t.hearingSub : null, live: true }
      : r?.error
        ? { main: '⚠️ ' + r.error, warn: true }
        : d.photo
          ? { main: t.photoGot, sub: t.photoGotSub }
          : { main: t.greet, sub: t.greetSub }

  const sentOk = req && !req.pending

  return (
    <div className={(dark ? 'app owner' : 'app owner light') + ' screen-' + screen}>
      {!online && <div className="offline-bar" role="status">📵 오프라인 · 저장된 화면으로 동작 · 의뢰는 연결되면 자동 전송</div>}
      <header className="topbar">
        <h1 className="brand" onClick={goHome}>
          <img src="/batari.webp" alt="" className="brand-face" />
          배탈 <small>VETAL</small>
        </h1>
        <div className="top-actions">
          <button className="icon-btn" onClick={() => setSheet('maint')} aria-label={t.maint}>
            🔔{urgent > 0 && <b className="badge-dot">{urgent}</b>}
          </button>
          <button className="icon-btn lang" onClick={() => setSheet('lang')} aria-label={t.langPick}>
            🌐 <span>{lang.toUpperCase()}</span>
          </button>
          <button className="icon-btn" onClick={toggleTheme} aria-label={dark ? t.theme.light : t.theme.dark}>
            {dark ? '☀️' : '🌙'}
          </button>
        </div>
      </header>

      {screen === 'home' ? (
        <main className="home">
          <div className="batari-stage">
            <div className={'bubble' + (bubble.warn ? ' warn' : '') + (bubble.live ? ' live' : '')} aria-live="polite">
              <b>{bubble.main}</b>
              {bubble.sub && <span>{bubble.sub}</span>}
            </div>
            <img
              src="/batari.webp"
              alt="배타리"
              className={'batari' + (listening ? ' listening' : '') + (d.busy ? ' thinking' : '')}
            />
            {d.photo && (
              <div className="photo-chip">
                <img src={d.photo.dataUrl} alt="" />
                <button onClick={() => d.setPhoto(null)} aria-label="사진 빼기">✕</button>
              </div>
            )}
          </div>

          <div className="home-actions">
            <div className="big-btns">
              <button
                className={'big mic' + (listening ? ' on' : '')}
                onClick={d.toggleMic}
                disabled={!d.speech.supported || d.busy}
                aria-label={t.micLabel}
              >
                <span className="ico">{listening ? <span className="rec" /> : '🎤'}</span>
                <span className="lbl">{listening ? t.listening : t.micLabel}</span>
              </button>
              <button className="big cam" onClick={() => d.fileRef.current?.click()} disabled={d.photoBusy || d.busy} aria-label={t.camLabel}>
                <span className="ico">📷</span>
                <span className="lbl">{d.photoBusy ? t.photoBusy : t.camLabel}</span>
              </button>
              {/* capture 속성 없음: 폰에서 '카메라 촬영 / 앨범 선택' 둘 다 가능 */}
              <input ref={d.fileRef} type="file" accept="image/*" hidden onChange={d.onPhoto} />
            </div>

            {d.photo && !listening && !d.busy && (
              <button className="text-link strong" onClick={d.run}>
                {t.photoOnly} →
              </button>
            )}
            {(typing || !d.speech.supported) && (
              <div className="type-box">
                <textarea value={d.symptom} onChange={(e) => d.setSymptom(e.target.value)} rows={2} placeholder={t.placeholder} />
                <button className="primary" onClick={d.run} disabled={!d.canRun}>
                  {d.busy ? t.busy : t.run}
                </button>
              </div>
            )}
            <div className="home-links">
              {!typing && d.speech.supported && (
                <button className="text-link" onClick={() => setTyping(true)}>
                  {t.typeLink}
                </button>
              )}
              {ok && (
                <button className="text-link" onClick={() => setScreen('result')}>
                  {t.lastView}
                </button>
              )}
            </div>
            {d.speech.error && <p className="note warn">{d.speech.error}</p>}
            {d.photoError && <p className="note warn">{d.photoError}</p>}
            {MOCK_MODE && <p className="note mock-note">샘플 결과 모드 (AI 키 없음 또는 ?mock=1)</p>}
          </div>
        </main>
      ) : (
        ok && (
          <>
            <Viewer
              selectedId={selectedId}
              view={view}
              setView={setView}
              onPick={pick}
              sev={sev}
              light={!dark}
              hint={false}
              labels={{ engine: t.engineRoom, ship: t.wholeShip }}
              partName={pName}
            />
            <section className="panel result-panel">
              <button className="text-link back" onClick={goHome}>
                {t.home}
              </button>
              {r === restored && savedAt && <p className="note saved-note">🗂 마지막 진단 · {timeLabel(savedAt)} (기기에 저장됨)</p>}

              <div className="diag-head">
                <div className="diag-title">
                  <b>{pName(part) ?? r.part_id}</b>
                  {lang !== 'ko' && part && <small className="ko-sub">{part.label}</small>}
                </div>
                {sevOf(r.severity) && (
                  <em className="sev" style={{ background: sevOf(r.severity).color }}>
                    {t.risk} {sevOf(r.severity).label}
                  </em>
                )}
              </div>
              {r.offline && <p className="note warn offline-note">📵 오프라인 임시 진단 · 기기 내장 예시 기준 (AI 아님)</p>}
              <Bi main={crew?.summary || r.summary} ko={crew ? r.summary : null} />
              {r.visual_finding && r.visual_finding !== '사진 없음' && <p className="note">📷 {r.visual_finding}</p>}
              {maint && (
                <p className="note maint-note">
                  🔧 {t.lastDone(maint.since)} · {t.dday(maint.dday)}
                </p>
              )}

              <div className={'card steps-card' + (r.severity === 'high' ? ' urgent' : '')}>
                <h2>🚨 {t.now}</h2>
                <ol className="steps-list">
                  {(crew?.emergency_steps?.length ? crew.emergency_steps : r.emergency_steps).map((s, i) => (
                    <Bi key={i} as="li" main={s} ko={crew ? r.emergency_steps[i] : null} />
                  ))}
                </ol>
              </div>

              <div className="card quote">
                <h2>🔧 {t.shopAction}</h2>
                <Bi main={crew?.action || r.action} ko={crew?.action ? r.action : null} />
                {r.required_parts?.length > 0 && (
                  <ul className="parts">
                    {r.required_parts.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            <div className="cta-bar">
              {req?.pending ? (
                <p className="sent" style={{ borderColor: '#8a94a6' }}>
                  📵 {t.pending}
                </p>
              ) : sentOk ? (
                <p className="sent with-face" style={{ borderColor: STATUS[req.status]?.color }}>
                  <img src="/batari-love.webp" alt="" />
                  <span>
                    {req.status === 'new' && t.sentNew}
                    {req.status === 'accepted' && t.sentAccepted}
                    {req.status === 'done' && t.sentDone}
                    <small>{t.sentThanks}</small>
                  </span>
                </p>
              ) : (
                <button className="primary request" onClick={send} disabled={sending || !supabase}>
                  {sending ? t.sending : supabase ? '📨 ' + t.quote : t.noShop}
                </button>
              )}
              {sendError && <p className="note warn">{sendError}</p>}
            </div>
          </>
        )
      )}

      {sheet && (
        <div className="sheet-backdrop" onClick={() => setSheet(null)}>
          <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-head">
              <b>{sheet === 'lang' ? '🌐 ' + t.langPick : '🔔 ' + t.maint}</b>
              <button className="icon-btn" onClick={() => setSheet(null)} aria-label={t.close}>
                ✕
              </button>
            </div>
            {sheet === 'lang' ? (
              <div className="lang-list">
                {LANGS.map((l) => (
                  <button
                    key={l.code}
                    className={l.code === lang ? 'on' : ''}
                    lang={l.code}
                    onClick={() => {
                      setLang(l.code)
                      setSheet(null)
                    }}
                  >
                    <span className="flag">{l.flag}</span> {l.label}
                  </button>
                ))}
              </div>
            ) : (
              <MaintCard t={t} lang={lang} bare onChange={(list) => setUrgent(list.filter((m) => m.level !== 'ok').length)} />
            )}
          </div>
        </div>
      )}
    </div>
  )
}
