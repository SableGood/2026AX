import { useEffect, useRef, useState } from 'react'
import Viewer from '../components/Viewer'
import MaintCard from '../components/MaintCard'
import { MOCK_MODE, useDiagnosis } from '../hooks/useDiagnosis'
import { partById, SEVERITY } from '../lib/parts'
import { dict, LANGS, langByCode, loadLang, partLabel, saveLang } from '../lib/i18n'
import { lastInspection } from '../lib/maintenance'
import { LIGHT_COLOR, SAIL_LEVEL, vesselStatus } from '../lib/status'
import { sailOf } from '../lib/gemini'
import { sendRepairRequest, subscribeRequests, STATUS } from '../lib/requests'
import { makeThumb } from '../lib/image'
import { supabase } from '../lib/supabase'
import { useOnline } from '../hooks/useOnline'
import { isNetworkError, loadLast, loadPending, saveLast, savePending } from '../lib/offline'

// 선원 언어 + 한국어(선장·정비소 확인용) 함께 표시. ko 가 없으면 한 줄만
function Bi({ main, ko, as: Tag = 'p', className = '' }) {
  return (
    <Tag className={'bi ' + className}>
      {main}
      {ko && ko !== main && <small className="ko-sub">🇰🇷 {ko}</small>}
    </Tag>
  )
}

const LIGHT_ICON = { ok: '🟢', warn: '🟡', stop: '🔴' }
const dateLabel = (iso) => new Date(iso).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' })

// 선주 화면 (/v/{선박코드}) · NFC 태그 · 점검원 링크 · 북마크로 바로 진입
//  홈: 배탈이 + 내 배 상태 신호등(운항 OK / 점검 필요 / 운항 불가) + 🎤 이상해요 · 📷 사진
//      신호등 누르면 이유 전체 (진단 + 점검·교체 일정, 기존 알림 통합)
//  결과: 상단 1/3 3D 부품 위치 · 한 줄 설명 · 지금 할 일 3개 · 하단 고정 정비소 견적 요청
//  헤더: 🌐 언어 (팝업)
export default function OwnerView({ vessel }) {
  const code = vessel.code
  const online = useOnline()
  const [lang, setLangState] = useState(loadLang)
  const t = dict(lang)
  function setLang(c) {
    setLangState(c)
    saveLang(c)
    document.documentElement.lang = c
  }

  const [last, setLast] = useState(() => loadLast(code))
  const [selectedId, setSelectedId] = useState(last?.result?.part_id ?? 'part_water_pump')
  const [view, setView] = useState('engine')
  // 보낸 의뢰 { id, status } · 연결 대기 { pending: true }
  const [req, setReq] = useState(() => (loadPending() ? { pending: true } : (last?.req ?? null)))
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState(null)
  const [retry, setRetry] = useState(0)
  const [screen, setScreen] = useState('home') // home | result
  const [sheet, setSheet] = useState(null) // lang | maint | photo
  const [typing, setTyping] = useState(false)
  const [tick, setTick] = useState(0) // 점검 완료 기록 → 신호등 다시 계산

  const d = useDiagnosis(
    (json, text) => {
      setSelectedId(json.part_id)
      setView('engine')
      setReq(null)
      setSendError(null)
      const v = { result: json, symptom: text, at: new Date().toISOString(), req: null }
      saveLast(v, code)
      setLast(v)
      setSheet(null)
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
  const crew = ok && lang !== 'ko' && r.crew_lang === lang ? r.crew : null
  const part = ok ? partById(r.part_id) : null
  const pName = (p) => partLabel(p, lang)

  // 신호등: 점검 주기 + 마지막 진단(수리 완료 전까지)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const st = vesselStatus(code, last ? { ...last, req } : null)
  const inspected = lastInspection(code)
  void tick

  // 마이크를 멈추면 (말한 내용이 있을 때) 바로 진단
  const wasListening = useRef(false)
  const { listening } = d.speech
  useEffect(() => {
    if (wasListening.current && !listening && d.fullText && !d.busy) d.run()
    wasListening.current = listening
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listening])

  // 의뢰 상태도 마지막 진단과 함께 저장
  useEffect(() => {
    const cur = loadLast(code)
    if (cur && !req?.pending) saveLast({ ...cur, req }, code)
  }, [req, code])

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
        if (isNetworkError(e)) timer = setTimeout(() => setRetry((n) => n + 1), 20000)
        else setSendError('자동 전송 실패 · ' + e.message)
      })
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [online, retry])

  // 보낸 의뢰의 상태 변화(정비소 접수 · 수리 완료) 실시간 수신 → 신호등 갱신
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
      const raw = d.fullText || last?.symptom
      const symptom = r.symptom_ko && r.crew_lang ? `${r.symptom_ko} (원문 · ${langByCode(r.crew_lang).name}: ${raw})` : raw
      payload = { vessel: `${vessel.name} (${vessel.code})`, symptom, result: r, thumb }
      if (!navigator.onLine) throw new Error('offline')
      const row = await sendRepairRequest(payload)
      setReq({ id: row.id, status: row.status })
    } catch (e) {
      if (payload && isNetworkError(e)) {
        savePending({ ...payload, at: new Date().toISOString() })
        setReq({ pending: true })
      } else setSendError(e.message)
    } finally {
      setSending(false)
    }
  }

  function onPhoto(e) {
    d.onPhoto(e)
    setSheet('photo')
  }

  function goHome() {
    d.setSymptom('')
    d.setPhoto(null)
    setTyping(false)
    setScreen('home')
  }

  // 신호등 이유 (한 줄 + 외 N건) · 누르면 전체 목록
  const reasonText = (x) =>
    x.kind === 'diag'
      ? t.suspect(pName(partById(x.diag.part_id))) + (req?.status === 'accepted' ? ` · 🛠 ${t.sentAccepted}` : '')
      : `${x.maint.label[lang] ?? x.maint.label.ko} · ${t.dday(x.maint.dday)}`
  const reason = st.reasons.length
    ? reasonText(st.reasons[0])
    : st.next
      ? `${t.nextCheck} · ${st.next.label[lang] ?? st.next.label.ko} ${t.dday(st.next.dday)}`
      : ''
  const moreN = st.reasons.length - 1
  const sail = ok ? sailOf(r) : null

  const header = (
    <header className="o-top">
      {screen === 'result' ? (
        <button className="o-back" onClick={goHome} aria-label={t.home}>
          ←
        </button>
      ) : (
        <img src="/vetali.webp" alt="" className="o-face" />
      )}
      <div className="o-ship">
        <b>{vessel.name}</b>
        <small>
          {vessel.ton}t · {vessel.port}
        </small>
      </div>
      <button className="o-icon lang" onClick={() => setSheet('lang')} aria-label={t.langPick}>
        🌐<span>{lang.toUpperCase()}</span>
      </button>
    </header>
  )

  return (
    <div className="vt owner2">
      {!online && <div className="offline-bar">📵 오프라인 · 저장된 화면 · 요청은 연결되면 자동 전송</div>}
      {header}

      {screen === 'home' ? (
        <main className="o-home">
          <button className={'light-card ' + st.level} style={{ '--lc': LIGHT_COLOR[st.level] }} onClick={() => setSheet('light')}>
            <img src="/vetali.webp" alt="배탈이" className={'o-mascot' + (d.busy ? ' thinking' : '')} />
            <div className="light-text">
              <span className="light-dot">{LIGHT_ICON[st.level]}</span>
              <b>{t.status[st.level]}</b>
              <small>{reason}</small>
              {moreN > 0 && <em className="light-n">{t.more(moreN)} ›</em>}
            </div>
          </button>

          <div className="o-actions">
            <button className="o-big mic" onClick={d.toggleMic} disabled={!d.speech.supported || d.busy}>
              <span className="ico">🎤</span>
              <span>{t.sayIt}</span>
            </button>
            <button className="o-big cam" onClick={() => d.fileRef.current?.click()} disabled={d.photoBusy || d.busy}>
              <span className="ico">📷</span>
              <span>{t.camLabel}</span>
            </button>
            <input ref={d.fileRef} type="file" accept="image/*" hidden onChange={onPhoto} />
          </div>

          {(typing || !d.speech.supported) && (
            <div className="o-type">
              <textarea value={d.symptom} onChange={(e) => d.setSymptom(e.target.value)} rows={2} placeholder={t.placeholder} />
              <button className="o-cta" onClick={d.run} disabled={!d.canRun}>
                {d.busy ? t.busy : t.run}
              </button>
            </div>
          )}
          <div className="o-foot">
            {inspected && <span>✅ {t.lastInspect(dateLabel(inspected))}</span>}
            {!typing && d.speech.supported && (
              <button className="o-link" onClick={() => setTyping(true)}>
                ⌨️
              </button>
            )}
          </div>
          {r?.error && <p className="o-err">⚠️ {r.error}</p>}
          {(d.speech.error || d.photoError) && <p className="o-err">{d.speech.error || d.photoError}</p>}
          {MOCK_MODE && <p className="o-mock">샘플 결과 모드</p>}
        </main>
      ) : (
        ok && (
          <>
            <Viewer
              selectedId={selectedId}
              view={view}
              setView={setView}
              onPick={(id) => setSelectedId(id)}
              sev={sev}
              light
              hint={false}
              labels={{ engine: t.engineRoom, ship: t.wholeShip }}
              partName={pName}
            />
            <section className="o-result">
              <div className={'o-verdict ' + SAIL_LEVEL[sail]} style={{ '--lc': LIGHT_COLOR[SAIL_LEVEL[sail]] }}>
                {LIGHT_ICON[SAIL_LEVEL[sail]]} {t.sail[sail]}
              </div>
              <div className="o-diag">
                <b>{pName(part) ?? r.part_id}</b>
              </div>
              {r.offline && <p className="o-err">📵 오프라인 임시 진단 (AI 아님)</p>}
              <Bi className="o-summary" main={crew?.summary || r.summary} ko={crew ? r.summary : null} />

              <h2 className="o-h">🚨 {t.now}</h2>
              <ol className="o-steps">
                {(crew?.emergency_steps?.length ? crew.emergency_steps : r.emergency_steps).map((s, i) => (
                  <li key={i}>
                    <span className="n">{i + 1}</span>
                    <Bi main={s} ko={crew ? r.emergency_steps[i] : null} />
                  </li>
                ))}
              </ol>
              {r.required_parts?.length > 0 && (
                <p className="o-parts">🔧 {r.required_parts.join(' · ')}</p>
              )}
            </section>
            <div className={'o-cta-bar' + (sail === 'stop' ? ' two' : '')}>
              {req?.pending ? (
                <p className="o-sent">📵 {t.pending}</p>
              ) : req ? (
                <p className="o-sent" style={{ borderColor: STATUS[req.status]?.color }}>
                  <img src="/sarangae.webp" alt="사랑애" />
                  <span>
                    {req.status === 'new' && t.sentNew}
                    {req.status === 'accepted' && t.sentAccepted}
                    {req.status === 'done' && '🎉 ' + t.sentDone}
                    <small>{t.sentThanks}</small>
                  </span>
                </p>
              ) : (
                <button className="o-cta" onClick={send} disabled={sending || !supabase}>
                  {sending ? t.sending : supabase ? '📨 ' + t.quote : t.noShop}
                </button>
              )}
              {sail === 'stop' && (
                <a className="o-122" href="tel:122">
                  {t.call122}
                </a>
              )}
              {sendError && <p className="o-err">{sendError}</p>}
            </div>
          </>
        )
      )}

      {/* 말하는 중 · 분석 중: 화면 전체 덮개 */}
      {(listening || d.busy) && (
        <div className="o-overlay">
          <img src="/vetali.webp" alt="" className={'o-mascot big' + (d.busy ? ' thinking' : ' talking')} />
          <b>{d.busy ? t.thinking : t.hearing}</b>
          {listening && <p className="o-live">{d.symptom || '…'}</p>}
          {listening && (
            <button className="o-stop" onClick={d.toggleMic}>
              <span className="rec" /> {t.doneTalking}
            </button>
          )}
        </div>
      )}

      {sheet && !d.busy && !listening && (
        <div className="sheet-backdrop" onClick={() => setSheet(null)}>
          <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-head">
              <b>
                {sheet === 'lang'
                  ? '🌐 ' + t.langPick
                  : sheet === 'light'
                    ? `${LIGHT_ICON[st.level]} ${t.status[st.level]}`
                    : '📷 ' + t.photoGot}
              </b>
              <button className="o-icon" onClick={() => setSheet(null)} aria-label={t.close}>
                ✕
              </button>
            </div>
            {sheet === 'lang' && (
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
            )}
            {sheet === 'light' && (
              <>
                {st.diag && (
                  <button
                    className={'diag-row ' + SAIL_LEVEL[sailOf(st.diag)]}
                    onClick={() => {
                      setSheet(null)
                      setScreen('result')
                    }}
                  >
                    <span>{LIGHT_ICON[SAIL_LEVEL[sailOf(st.diag)]]}</span>
                    <b>{reasonText({ kind: 'diag', diag: st.diag })}</b>
                    <small>{t.sail[sailOf(st.diag)]} ›</small>
                  </button>
                )}
                <MaintCard t={t} lang={lang} code={code} bare onChange={() => setTick((n) => n + 1)} />
              </>
            )}
            {sheet === 'photo' && (
              <div className="photo-sheet">
                {d.photoBusy && <p>{t.photoBusy}</p>}
                {d.photo && <img src={d.photo.dataUrl} alt="" />}
                <div className="photo-btns">
                  <button
                    onClick={() => {
                      setSheet(null)
                      d.toggleMic()
                    }}
                    disabled={!d.speech.supported || !d.photo}
                  >
                    {t.addVoice}
                  </button>
                  <button className="o-cta" onClick={d.run} disabled={!d.photo}>
                    {t.checkPhoto}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
