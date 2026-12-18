import { useEffect, useRef, useState } from 'react'
import Viewer from '../components/Viewer'
import SymptomCard from '../components/SymptomCard'
import PartPicker from '../components/PartPicker'
import ViewTabs from '../components/ViewTabs'
import MaintCard from '../components/MaintCard'
import { useDiagnosis } from '../hooks/useDiagnosis'
import { partById, SEVERITY } from '../lib/parts'
import { dict, LANGS, langByCode, loadLang, partLabel, saveLang } from '../lib/i18n'
import { scheduleForPart } from '../lib/maintenance'
import { sendRepairRequest, subscribeRequests, STATUS } from '../lib/requests'
import { makeThumb } from '../lib/image'
import { supabase } from '../lib/supabase'
import { useOnline } from '../hooks/useOnline'
import { isNetworkError, loadLast, loadPending, saveLast, savePending, timeLabel } from '../lib/offline'

const VESSEL = '샘플호' // 대회 전: 더미 선박명

// 단계 제목 (① 증상 입력 · ② 원인 추정 · ③ 긴급 조치 · ④ 견적 요청)
function StepTitle({ n, children }) {
  return (
    <h2 className="step-title">
      <span className="num">{n}</span>
      {children}
    </h2>
  )
}

// 선원 언어 + 한국어(선장·정비소 확인용) 함께 표시. ko 가 없으면 한 줄만
function Bi({ main, ko, as: Tag = 'p' }) {
  return (
    <Tag className="bi">
      {main}
      {ko && ko !== main && <small className="ko-sub">🇰🇷 {ko}</small>}
    </Tag>
  )
}

// 진단 흐름 단계 표시줄. 누르면 해당 단계로 스크롤
function FlowSteps({ t, step, refs }) {
  return (
    <ol className="flow">
      {t.steps.map((label, i) => {
        const n = i + 1
        const cls = n < step ? 'done' : n === step ? 'cur' : ''
        return (
          <li key={n} className={cls}>
            <button onClick={() => refs[i]?.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })} disabled={n > step}>
              <span className="num">{n < step ? '✓' : n}</span>
              <span className="lbl">{label}</span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

// 선주 모바일 뷰: 진단 흐름 중심 (증상 입력 → 원인 추정 → 긴급 조치 → 정비소 견적 요청)
// 3D 는 '이 부품 위치' 보조 화면 · 다국어(선원) · 교체·점검주기 알림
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
  const resultRef = useRef(null)
  const stepRefs = [useRef(null), resultRef, useRef(null), useRef(null)]
  const restored = last?.result ?? null // 앱을 다시 열었을 때 불러온 결과

  const d = useDiagnosis(
    (json, text) => {
      setSelectedId(json.part_id)
      setView('engine')
      setReq(null)
      setSendError(null)
      const at = new Date().toISOString()
      setSavedAt(at)
      saveLast({ result: json, symptom: text, at, req: null })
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
  const step = !ok ? 1 : req ? 4 : 3
  const part = ok ? partById(r.part_id) : null
  const maint = ok ? scheduleForPart(r.part_id) : null
  const pName = (p) => partLabel(p, lang)

  // 진단 결과가 나오면 결과 카드로 스크롤
  useEffect(() => {
    if (r && r !== restored) resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [r, restored])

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

  const sendBox = (
    <div className="send">
      {req?.pending ? (
        <p className="sent" style={{ borderColor: '#8a94a6' }}>
          📵 {t.pending}
        </p>
      ) : req ? (
        <p className="sent" style={{ borderColor: STATUS[req.status]?.color }}>
          {req.status === 'new' && '✅ ' + t.sentNew}
          {req.status === 'accepted' && '🛠 ' + t.sentAccepted}
          {req.status === 'done' && '🎉 ' + t.sentDone}
        </p>
      ) : (
        <button className="primary request" onClick={send} disabled={sending || !supabase}>
          {sending ? t.sending : supabase ? '📨 ' + t.quote : t.noShop}
        </button>
      )}
      {sendError && <p className="note warn">{sendError}</p>}
    </div>
  )

  return (
    <div className={dark ? 'app owner' : 'app owner light'}>
      <ViewTabs />
      <header className="topbar">
        <h1 className="brand"><img src="/logo.svg" alt="" className="logo" />배탈방지위원회</h1>
        <button className="theme" onClick={toggleTheme} aria-label="화면 밝기 전환">
          {dark ? t.theme.light : t.theme.dark}
        </button>
      </header>
      <nav className="lang-bar" aria-label={t.langPick}>
        {LANGS.map((l) => (
          <button key={l.code} className={l.code === lang ? 'on' : ''} onClick={() => setLang(l.code)} lang={l.code} aria-pressed={l.code === lang}>
            <span className="flag">{l.flag}</span> {l.label}
          </button>
        ))}
      </nav>

      <section className="panel">
        <FlowSteps t={t} step={step} refs={stepRefs} />

        <div ref={stepRefs[0]} />
        <SymptomCard d={d} friendly t={t} lang={lang} title={<StepTitle n={1}>{t.ask}</StepTitle>} />

        <div ref={resultRef} className="anchor" />
        {ok && r === restored && savedAt && (
          <p className="note saved-note">🗂 마지막 진단 · {timeLabel(savedAt)} (기기에 저장됨)</p>
        )}
        {r?.error && (
          <div className="card result">
            <p className="error">⚠️ {r.error}</p>
          </div>
        )}

        {ok && (
          <>
            {/* ② 원인 추정 + 이 부품 위치 (3D 보조) */}
            <div className="card result">
              <StepTitle n={2}>{t.cause}</StepTitle>
              <div className="result-head">
                <b>
                  {pName(part) ?? r.part_id}
                  {lang !== 'ko' && part && <small className="ko-sub inline"> {part.label}</small>}
                </b>
                {sevOf(r.severity) && <em style={{ background: sevOf(r.severity).color }}>{t.risk} {sevOf(r.severity).label}</em>}
              </div>
              {r.offline && (
                <p className="note warn offline-note">📵 오프라인 임시 진단 · 기기 내장 예시 기준 (AI 아님) · 연결되면 다시 진단 권장</p>
              )}
              <Bi main={crew?.summary || r.summary} ko={crew ? r.summary : null} />
              {maint && <p className="note maint-note">🔧 {t.lastDone(maint.since)} · {t.dday(maint.dday)}</p>}
              {r.visual_finding && r.visual_finding !== '사진 없음' && (
                <div className="block">
                  <h3>📷 {t.photoFinding}</h3>
                  <p>{r.visual_finding}</p>
                </div>
              )}
              <div className="block where">
                <h3>📍 {t.where}</h3>
                <div className="where-3d">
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
                </div>
                <details className="fold sub">
                  <summary>{t.otherPart}</summary>
                  <PartPicker selectedId={selectedId} onPick={pick} />
                </details>
              </div>
            </div>

            {/* ③ 긴급 조치 3단계 */}
            <div ref={stepRefs[2]} className="anchor" />
            <div className="card steps-card">
              <StepTitle n={3}>🚨 {t.now}</StepTitle>
              <ol className="steps-list">
                {(crew?.emergency_steps?.length ? crew.emergency_steps : r.emergency_steps).map((s, i) => (
                  <Bi key={i} as="li" main={s} ko={crew ? r.emergency_steps[i] : null} />
                ))}
              </ol>
            </div>

            {/* ④ 정비소 견적 요청 */}
            <div ref={stepRefs[3]} className="anchor" />
            <div className="card result quote">
              <StepTitle n={4}>{t.quote}</StepTitle>
              <p className="note">{t.quoteHint}</p>
              <div className="block">
                <h3>🔧 {t.shopAction}</h3>
                <Bi main={crew?.action || r.action} ko={crew?.action ? r.action : null} />
                {r.required_parts?.length > 0 && (
                  <ul className="parts">
                    {r.required_parts.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                )}
              </div>
              {sendBox}
            </div>
          </>
        )}

        <MaintCard t={t} lang={lang} />
      </section>
    </div>
  )
}
