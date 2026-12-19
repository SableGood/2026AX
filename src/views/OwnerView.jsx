import { useEffect, useRef, useState } from 'react'
import Viewer from '../components/Viewer'
import MaintCard from '../components/MaintCard'
import { Chev, IcCam, IcClock, IcGlobe, IcMic } from '../components/Icons'
import { MOCK_MODE, useDiagnosis } from '../hooks/useDiagnosis'
import { partById, SEVERITY } from '../lib/parts'
import { dict, LANGS, langByCode, loadLang, partLabel, saveLang, SAMPLE_LABELS } from '../lib/i18n'
import { lastInspection, markDone, MAINT_ITEMS } from '../lib/maintenance'
import { LIGHT_COLOR, SAIL_LEVEL, vesselStatus } from '../lib/status'
import { sailOf } from '../lib/gemini'
import { bookSlot, getRequest, sendRepairRequest, stageOf, subscribeRequests } from '../lib/requests'
import { SAMPLES } from '../lib/samples'
import { LIVE_KM, LIVE_SHOP, PORTS, SHOPS, PARTNER, recommendSlot, slotLabel } from '../lib/shops'
import CostCard from '../components/CostCard'
import ShopFinder from '../components/ShopFinder'
import PartInfo, { ddayText } from '../components/PartInfo'
import { snapshot } from '../lib/fleet'
import { useSpeak } from '../hooks/useSpeak'
import { addHistory, loadHistory } from '../lib/history'
import { makeThumb } from '../lib/image'
import { supabase } from '../lib/supabase'
import { useOnline } from '../hooks/useOnline'
import { useGeo } from '../hooks/useGeo'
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
const MOOD_IMG = { ok: '/vetali-ok.webp', warn: '/vetali-warn.webp', stop: '/vetali-stop.webp' }
const dateLabel = (iso) => new Date(iso).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' })
const won = (n) => (Number(n) > 0 ? '₩ ' + Number(n).toLocaleString('ko-KR') : '₩ -')

// 배 컨디션 = 배탈이 표정 (신호등 초록 · 노랑 · 빨강)
function Mood({ level, t, compact }) {
  const m = t.mood[level]
  return (
    <div className={'o-mood ' + level + (compact ? ' compact' : '')} style={{ '--lc': LIGHT_COLOR[level] }}>
      <img src={MOOD_IMG[level]} alt={'배탈이 · ' + m.label} />
      <b>{m.label}</b>
      {!compact && <small>{m.sub}</small>}
    </div>
  )
}

// 선주 화면 (/v/{선박코드}) · NFC 태그 · 점검원 링크 · 북마크로 바로 진입 (로그인 · 가입 없음)
//  home     배탈이 + 운항 신호등 + 🎤 이상해요 · 📷 사진 (광고 없음)
//           신호등 탭 → 이유 + 점검·교체 일정 + 출항 전 자가점검
//  result   3D 부품 위치 + 옆 배탈이 표정(배 컨디션) · 지금 할 일 3개 · 해결됨 / 정비소 견적
//           운항 불가(stop) → 긴급 화면: 안전 먼저 · 해경 122 · VHF 16 · 위치 (광고 없음)
//  request  보낼 내용 · 정비소 선택 · 선주 동의 → 전송
//  booking  진행 단계 · 정비소 견적 · 예약 시간 선택
//  done     정비사 확정 · AI 추정 비교 · 정비 이력
//  precheck 출항 전 자가점검
export default function OwnerView({ vessel, vesselData }) {
  const code = vessel.code
  const online = useOnline()
  const geo = useGeo() // 근처 정비소 · 정비 요청 위치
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
  // 보낸 의뢰 { id, status, quote, booking, confirm } · 연결 대기 { pending: true }
  const [req, setReq] = useState(() => (loadPending() ? { pending: true } : (last?.req ?? null)))
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState(null)
  const [retry, setRetry] = useState(0)
  const [screen, setScreen] = useState('home')
  const [sheet, setSheet] = useState(null) // lang | light | photo
  const [typing, setTyping] = useState(false)
  const [tick, setTick] = useState(0) // 점검 완료 기록 → 신호등 다시 계산
  const [agree, setAgree] = useState(true)
  const [slot, setSlot] = useState(null)
  const [checks, setChecks] = useState([])
  const [pos, setPos] = useState(null) // 긴급 · 내 위치
  const [show3d, setShow3d] = useState(false) // 긴급 화면에서 부품 위치 보기

  function update(v) {
    saveLast(v, code)
    setLast(v)
  }
  // 빨강 유지: 해결 전 빨강(stop) 진단 → 다음 진단이 노랑 · 초록이어도 홈 신호등 빨강 유지
  //   풀리는 조건 = 선주 '직접 조치로 해결됐어요' 또는 정비소 수리 완료 확인
  const lastRef = useRef(last)
  lastRef.current = last

  const d = useDiagnosis(
    (json, text) => {
      setSelectedId(json.part_id)
      setView('engine')
      setReq(null)
      setSendError(null)
      setShow3d(false)
      const hold = sailOf(json) === 'stop' ? null : openStop(lastRef.current)
      update({ result: json, symptom: text, at: new Date().toISOString(), req: null, hold })
      setSheet(null)
      setScreen('result')
      autoRead.current = true
    },
    '',
    last?.result ?? null,
    lang,
  )
  const r = d.result
  const ok = r && !r.error
  const sevOf = (k) => (SEVERITY[k] ? { ...SEVERITY[k], label: t.sev[k] } : null)
  const crew = ok && lang !== 'ko' && r.crew_lang === lang ? r.crew : null
  const part = ok ? partById(r.part_id) : null
  const pName = (p) => partLabel(p, lang)
  const tts = useSpeak(langByCode(lang).speech)
  // 화면이 바뀌면 읽기 중단
  useEffect(() => tts.stop(), [screen]) // eslint-disable-line react-hooks/exhaustive-deps
  // 새 진단 결과 → 자동으로 읽기 (모바일 자동재생 제한 대비: 첫 터치 때 음성 잠금 해제)
  const autoRead = useRef(false)
  useEffect(() => tts.unlockOnTouch(), []) // eslint-disable-line react-hooks/exhaustive-deps

  // 신호등: 점검 주기 + 마지막 진단(수리 완료 · 해결됨 전까지)
  const st = vesselStatus(code, last ? { ...last, req } : null)
  // 정기점검: 선박 DB (KOMSA · 정비소 기록) 와 이 기기 기록 중 최근
  const inspected = [lastInspection(code), vessel.db?.inspected_at].filter(Boolean).sort().pop() ?? null
  const myParts = vesselData?.parts ?? []
  const myPart = ok ? myParts.find((p) => p.part_id === r.part_id) : null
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
        if (alive) setReq(row)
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

  // 보낸 의뢰: 최신 상태 불러오기 + 변화(접수 · 견적 · 완료) 실시간 수신 → 화면 · 신호등 갱신
  useEffect(() => {
    if (!req?.id) return
    let alive = true
    if (online)
      getRequest(req.id)
        .then((row) => alive && row && setReq((cur) => ({ ...cur, ...row })))
        .catch(() => {})
    const off = subscribeRequests((p) => {
      if (p.new?.id) setReq((cur) => ({ ...cur, ...p.new }))
    }, `id=eq.${req.id}`)
    return () => {
      alive = false
      off()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [req?.id, online])

  async function send() {
    setSending(true)
    setSendError(null)
    let payload = null
    try {
      const thumb = d.photo ? await makeThumb(d.photo.dataUrl) : null
      const raw = d.fullText || last?.symptom
      const symptom = r.symptom_ko && r.crew_lang ? `${r.symptom_ko} (원문 · ${langByCode(r.crew_lang).name}: ${raw})` : raw
      payload = {
        vessel: `${vessel.name} (${vessel.code})`,
        vessel_code: vessel.code,
        part_info: withLocation(snapshot(vesselData?.data, r.part_id), geo.status === 'ok' ? geo.pos : null),
        symptom,
        result: r,
        thumb,
      }
      if (!navigator.onLine) throw new Error('offline')
      const row = await sendRepairRequest(payload)
      setReq(row)
      setScreen('booking')
    } catch (e) {
      if (payload && isNetworkError(e)) {
        savePending({ ...payload, at: new Date().toISOString() })
        setReq({ pending: true })
        setScreen('booking')
      } else setSendError(e.message)
    } finally {
      setSending(false)
    }
  }

  async function book() {
    const s = slot ?? req?.quote?.slots?.[0]
    if (!s) return
    setSending(true)
    setSendError(null)
    try {
      const row = await bookSlot(req.id, s)
      setReq((cur) => ({ ...cur, ...row }))
    } catch (e) {
      setSendError(e.message)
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
    setSendError(null)
    setScreen('home')
  }

  // 자가 조치로 해결 → 신호등에서 빠지고 이력에 남김
  function solved() {
    update({ ...last, resolved: true, hold: null })
    addHistory(code, { kind: 'self', title: `${pName(part)} · 자가 조치`, part_id: r.part_id })
    goHome()
  }

  // 정비소 수리 완료 확인 → 이력 + 해당 부품 교체 주기 다시 시작
  function ackDone() {
    if (!last?.ack) {
      const c = req?.confirm
      const pid = c?.part_id ?? r?.part_id
      addHistory(code, { kind: 'shop', title: c?.detail || `${pName(partById(pid))} 수리`, part_id: pid })
      MAINT_ITEMS.filter((m) => m.part_id === pid).forEach((m) => markDone(code, m.id))
      update({ ...last, req, ack: true, hold: null })
      setTick((n) => n + 1)
    }
    goHome()
  }

  function savePrecheck() {
    addHistory(code, { kind: 'precheck', title: t.precheck })
    setChecks([])
    goHome()
  }

  function findMe() {
    if (!navigator.geolocation) return
    setPos('busy')
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const v = { lat: p.coords.latitude.toFixed(4), lng: p.coords.longitude.toFixed(4) }
        setPos(v)
        const text = `${vessel.name} 긴급 · 위치 ${v.lat}, ${v.lng} https://maps.google.com/?q=${v.lat},${v.lng}`
        if (navigator.share) navigator.share({ text }).catch(() => {})
        else navigator.clipboard?.writeText(text).catch(() => {})
      },
      () => setPos(null),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  // 신호등 이유 (한 줄 + 외 N건) · 누르면 전체 목록
  const reasonText = (x) =>
    x.kind === 'diag'
      ? (x.held ? t.holdRed + ' · ' : '') + t.suspect(pName(partById(x.diag.part_id))) + (req?.status === 'accepted' ? ` · 🛠 ${t.sentAccepted}` : '')
      : `${x.maint.label[lang] ?? x.maint.label.ko} · ${t.dday(x.maint.dday)}`
  const reason = st.reasons.length
    ? reasonText(st.reasons[0])
    : st.next
      ? `${t.nextCheck} · ${st.next.label[lang] ?? st.next.label.ko} ${t.dday(st.next.dday)}`
      : ''
  const moreN = st.reasons.length - 1
  const sail = ok ? sailOf(r) : null
  const level = sail ? SAIL_LEVEL[sail] : st.level
  const stage = stageOf(req)
  const steps = ok ? (crew?.emergency_steps?.length ? crew.emergency_steps : r.emergency_steps) : []
  const slotText = (iso) => {
    const s = slotLabel(iso, lang)
    return `${s.day} ${s.time}`
  }

  // AI 음성 출력: 진단 요약 + 응급조치 (선택 언어)
  const speakLines = ok ? [crew?.summary || r.summary, ...steps.map((x, i) => `${i + 1}. ${x}`)] : []
  useEffect(() => {
    if (!autoRead.current || !ok || screen !== 'result') return
    autoRead.current = false
    const id = setTimeout(() => tts.speak(speakLines), 400)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, r])
  const speakBtn = tts.supported && ok && (
    <button className={'v-speak' + (tts.speaking ? ' on' : '')} onClick={() => tts.toggle(speakLines)} aria-pressed={tts.speaking}>
      {tts.speaking ? '⏹ ' + t.listenStop : '🔊 ' + t.listen}
    </button>
  )

  // 화면 데이터가 없으면 (예: 진단 결과 없음) 홈으로
  const screenOk =
    screen === 'home' || screen === 'precheck' || screen === 'done' || (screen === 'booking' && Boolean(req)) || (['result', 'request'].includes(screen) && ok)
  useEffect(() => {
    if (!screenOk) setScreen('home')
  }, [screenOk])

  const back = (to = 'home') => (
    <button className="o-back" onClick={() => (to === 'home' ? goHome() : setScreen(to))} aria-label={t.home}>
      <Chev size={18} style={{ transform: 'scaleX(-1)' }} /> {t.goBack}
    </button>
  )
  const header = (title, sub, to) => (
    <header className="o-top">
      {screen === 'home' ? <img src="/vetali.webp" alt="" className="o-face" /> : back(to)}
      <div className="o-ship">
        <b>{title ?? vessel.name}</b>
        <small>{sub ?? `${vessel.ton}t · ${vessel.port}`}</small>
      </div>
      {screen === 'home' && (
        <button className="o-icon lang" onClick={() => setSheet('lang')} aria-label={t.langPick}>
          🌐<span>{lang.toUpperCase()}</span>
        </button>
      )}
    </header>
  )

  // 시안 선박 줄: 아바타 + 이름 + 톤수 배지 / 항구 · 주소 (+ 오른쪽 배지)
  const shipRow = (right) => (
    <div className="v-ship">
      <img src="/vetali.webp" alt="" className="v-avatar" />
      <div className="v-name">
        <b>
          {vessel.name} <em>{vessel.ton}t</em>
        </b>
        <small>
          <i /> {vessel.port} · /v/{vessel.code}
        </small>
      </div>
      {right}
    </div>
  )
  const homeHeader = (
    <header className="v-head">
      {shipRow()}
      <div className="v-tools">
        <button className="v-pillbtn" onClick={() => setSheet('history')}>
          <IcClock width="20" height="20" /> {t.history}
        </button>
        <label className="v-pillbtn v-lang">
          <IcGlobe width="20" height="20" />
          <select value={lang} onChange={(e) => setLang(e.target.value)} aria-label={t.langPick}>
            {LANGS.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
      </div>
    </header>
  )

  // 결과 하단: 의뢰 진행 상태 (누르면 견적 · 예약 화면)
  const reqBar = req && (
    <button className="o-sent" onClick={() => setScreen(req.status === 'done' ? 'done' : 'booking')}>
      <img src="/sarangae.webp" alt="사랑애" />
      <span>
        {req.pending
          ? '📵 ' + t.pending
          : req.status === 'done'
            ? '🎉 ' + t.repairDone
            : req.booking?.slot
              ? t.booked(slotText(req.booking.slot))
              : req.quote
                ? t.flow[2] + ' · ' + won(req.quote.total)
                : req.status === 'accepted'
                  ? t.sentAccepted
                  : t.sentNew}
        <small>{t.sentThanks}</small>
      </span>
      <em>›</em>
    </button>
  )

  let body = null
  if (screen === 'home') {
    body = (
      <main className="o-home">
        <button className={'v-card ' + st.level} style={{ '--lc': LIGHT_COLOR[st.level] }} onClick={() => setSheet('light')}>
          <div className="v-card-top">
            <span className="v-pill">
              <i /> {t.pillState} · {t.pill[st.level]}
            </span>
            {inspected && <small>{t.lastCheck(`${new Date(inspected).getMonth() + 1}.${String(new Date(inspected).getDate()).padStart(2, '0')}`)}</small>}
          </div>
          <img src={MOOD_IMG[st.level]} alt="배탈이" className={'o-mascot' + (d.busy ? ' thinking' : '')} />
          <h1 className="v-headline">
            {t.headline[st.level](vessel.name).map((x, i) => (
              <span key={i}>{x}</span>
            ))}
          </h1>
          {st.level === 'ok' ? (
            <p className="v-hint">{t.hintOk}</p>
          ) : (
            <p className="v-hint reason">
              {reason}
              {moreN > 0 && <em className="light-n">{t.more(moreN)} ›</em>}
            </p>
          )}
        </button>

        {req && !req.pending && stage >= 2 && !last?.ack && (
          <button className="o-banner" onClick={() => setScreen(stage === 4 ? 'done' : 'booking')}>
            <img src="/sarangae.webp" alt="사랑애" />
            <span>
              <b>{stage === 4 ? '🎉 ' + t.repairDone : stage === 3 ? t.booked(slotText(req.booking.slot)) : t.flow[2] + ' · ' + won(req.quote?.total)}</b>
              <small>{SHOPS[0].name}</small>
            </span>
            <em>›</em>
          </button>
        )}

        <button className="v-mic" onClick={d.toggleMic} disabled={!d.speech.supported || d.busy}>
          <span className="v-mic-ic">
            <IcMic width="44" height="44" />
          </span>
          <span className="v-mic-t">
            <b>{t.explain}</b>
            <small>{t.explainSub}</small>
          </span>
          <Chev size={30} />
        </button>
        <button className="v-photo" onClick={() => d.fileRef.current?.click()} disabled={d.photoBusy || d.busy}>
          <IcCam width="44" height="44" />
          <span>
            <b>{t.photoOpt}</b>
            <small>{t.photoSub}</small>
          </span>
          <Chev size={24} />
        </button>
        <input ref={d.fileRef} type="file" accept="image/*" hidden onChange={onPhoto} />

        {(typing || !d.speech.supported) && (
          <div className="o-type">
            <div className="o-chips">
              {SAMPLES.map((s, i) => (
                <button key={i} className={d.picked.includes(i) ? 'on' : ''} onClick={() => d.togglePick(i)}>
                  {SAMPLE_LABELS[lang]?.[i] ?? s.label}
                </button>
              ))}
            </div>
            <textarea value={d.symptom} onChange={(e) => d.setSymptom(e.target.value)} rows={2} placeholder={t.placeholder} />
            <button className="o-cta" onClick={d.run} disabled={!d.canRun}>
              {d.busy ? t.busy : t.run}
            </button>
          </div>
        )}
        <div className="o-foot">
          {!typing && d.speech.supported && (
            <button className="o-link" onClick={() => setTyping(true)}>
              {t.instead}
            </button>
          )}
        </div>
        {r?.error && <p className="o-err">⚠️ {r.error}</p>}
        {(d.speech.error || d.photoError) && <p className="o-err">{d.speech.error || d.photoError}</p>}
        {MOCK_MODE && <p className="o-mock">샘플 결과 모드</p>}
      </main>
    )
  } else if (screen === 'result' && ok && sail === 'stop' && !show3d) {
    // 긴급: 안전 먼저 · 구조기관 신고 (광고 없음)
    body = (
      <>
        <div className="o-sos-head">
          <div className="o-sos-row">
            <button className="o-back light" onClick={goHome} aria-label={t.home}>
              ←
            </button>
            <span>{vessel.name} · 🚨</span>
            <img src={MOOD_IMG.stop} alt={'배탈이 · ' + t.mood.stop.label} />
          </div>
          <h1>{t.safety}</h1>
          <p>
            {pName(part)} · {t.safetySub}
          </p>
        </div>
        <section className="o-result sos">
          <a className="o-122 big" href="tel:122">
            📞 {t.call122.replace('📞 ', '')}
          </a>
          <div className="o-sos-grid">
            <div className="o-sos-box">
              <small>{t.radio}</small>
              <b>VHF 16</b>
            </div>
            <button className="o-sos-box" onClick={findMe}>
              <small>{t.myPos}</small>
              <b>{pos === 'busy' ? t.posBusy : pos ? `${pos.lat}, ${pos.lng}` : '📍'}</b>
            </button>
          </div>
          <div className="v-h3row">
            <h2 className="o-h">{t.doNow}</h2>
            {speakBtn}
          </div>
          <ol className="o-steps dark">
            {steps.map((s, i) => (
              <li key={i}>
                <span className="n">{i + 1}</span>
                <Bi main={s} ko={crew ? r.emergency_steps[i] : null} />
              </li>
            ))}
          </ol>
          <p className="o-warn">{t.noRepair}</p>
          {r.safety?.rules?.length > 0 && <p className="o-note">🛡 안전 규칙 · {r.safety.rules.map((x) => x.label ?? x.id).join(' · ')}</p>}
          <button className="o-ghost" onClick={() => setShow3d(true)}>
            {t.seeWhere}
          </button>
        </section>
        <div className="o-cta-bar">
          {reqBar || (
            <button className="o-cta dark" onClick={() => setScreen('request')}>
              {t.afterSafe}
            </button>
          )}
        </div>
      </>
    )
  } else if (screen === 'result' && ok) {
    const symptomKo = r.symptom_ko || last?.symptom || d.fullText || '-'
    // 확신 낮음 (0.6 미만): 특정 부품 · 비용 · 광고 대신 '정비소 확인 먼저' 안내
    const lowConf = typeof r.confidence === 'number' && r.confidence < 0.6
    body = (
      <>
        <header className="v-rhead">
          {back()}
          <b>{t.resultTitle}</b>
        </header>
        <section className="o-result v-result">
          {shipRow(
            <span className={'v-pill ' + level} style={{ '--lc': LIGHT_COLOR[level] }}>
              <i /> {t.sailPill[sail]}
            </span>,
          )}
          <div className="v-duo">
            <div className="v-box">
              <div className="v-3d">
                <Viewer vessel={code} selectedId={selectedId} view={view} setView={setView} onPick={(id) => setSelectedId(id)} light compact hint={false} />
                <button className="v-zoom" onClick={() => setShow3d('big')} aria-label={t.enlarge}>
                  ⤢
                </button>
              </div>
            </div>
            <div className={'v-box mood ' + level} style={{ '--lc': LIGHT_COLOR[level] }}>
              <img src={MOOD_IMG[level]} alt={'배탈이 · ' + t.mood[level].label} />
            </div>
          </div>

          <div className="v-panel">
            <div className="v-cause">
              <b>{pName(part) ?? r.part_id}</b>
              <Bi main={crew?.summary || r.summary} ko={crew ? r.summary : null} />
              {typeof r.confidence === 'number' && <em>{t.conf(r.confidence)}</em>}
            </div>
            {r.offline && <p className="o-err">📵 오프라인 임시 진단 (AI 아님)</p>}
            <div className="v-h3row">
              <h3>{t.first3}</h3>
              {speakBtn}
            </div>
            <ol className="v-steps">
              {steps.map((x, i) => {
                const [main, ...rest] = String(x).split(' · ')
                return (
                  <li key={i}>
                    <span className="n">{i + 1}</span>
                    <div>
                      <b>{main}</b>
                      {rest.length > 0 && <small>{rest.join(' · ')}</small>}
                      {crew && r.emergency_steps[i] && <small className="ko-sub">🇰🇷 {r.emergency_steps[i]}</small>}
                    </div>
                  </li>
                )
              })}
            </ol>
            {!lowConf && r.required_parts?.length > 0 && <p className="o-parts">🔧 {r.required_parts.join(' · ')}</p>}
            {r.safety?.rules?.length > 0 && <p className="o-note">🛡 안전 규칙 · {r.safety.rules.map((x) => x.label ?? x.id).join(' · ')}</p>}
          </div>

          {lowConf && (
            <div className="v-panel v-lowconf">
              <b>🤔 {t.lowConfTitle}</b>
              <p>{t.lowConfBody}</p>
            </div>
          )}

          {!lowConf && myPart && (
            <div className="v-panel">
              <div className="v-panel-h">
                <h2>
                  <i className="teal" /> {t.myPart}
                </h2>
                <span className="v-sample">{t.fromRegistry}</span>
              </div>
              <PartInfo p={myPart} title={pName(part) ?? myPart.label} />
            </div>
          )}

          {!lowConf && <CostCard partId={r.part_id} sail={sail} t={t} />}

          <div className="v-panel">
            <div className="v-panel-h">
              <h2>
                <i /> {t.handover}
              </h2>
              {req && !req.pending && <span className="v-ready">{t.sentBadge}</span>}
            </div>
            <dl className="v-table">
              <dt>{t.hoSymptom}</dt>
              <dd>{symptomKo}</dd>
              <dt>{t.hoShop}</dt>
              <dd>
                {LIVE_SHOP.name} ({LIVE_KM(PORTS[vessel.port])}km · {t.shopOpen})
              </dd>
            </dl>
          </div>

          {!lowConf && sail !== 'stop' && !req && r.required_parts?.length > 0 && (
            <div className="o-ad" aria-label={t.adTag}>
              <span className="ad-tag">{t.adTag}</span>
              <b>
                {r.required_parts[0]} · {PARTNER.name}
              </b>
              <small>{t.adNote}</small>
            </div>
          )}
        </section>
        <div className="o-cta-bar v-cta-bar">
          {reqBar || (
            <>
              <button className="v-send" onClick={() => setScreen('request')} disabled={!supabase}>
                {supabase ? t.sendHandover : t.noShop} <Chev size={22} />
              </button>
              {sail === 'stop' ? (
                <a className="v-sublink red" href="tel:122">
                  {t.call122}
                </a>
              ) : (
                <button className="v-sublink" onClick={solved}>
                  ✓ {t.solvedLink}
                </button>
              )}
            </>
          )}
          {sendError && <p className="o-err">{sendError}</p>}
        </div>
        {show3d === 'big' && (
          <div className="v-big3d">
            <Viewer
              vessel={code}
              selectedId={selectedId}
              view={view}
              setView={setView}
              onPick={(id) => setSelectedId(id)}
              sev={sevOf(r.severity)}
              light
              hint={false}
              labels={{ engine: t.engineRoom, ship: t.wholeShip }}
              partName={pName}
            />
            <button className="v-close" onClick={() => setShow3d(true)} aria-label={t.close}>
              ✕
            </button>
          </div>
        )}
      </>
    )
  } else if (screen === 'request' && ok) {
    body = (
      <>
        {header(t.sendTitle, `${vessel.name} · ${pName(part)}`, 'result')}
        <section className="o-result">
          <div className="o-card">
            <h2>{t.sendWhat}</h2>
            <ul className="o-checks">
              <li>✓ {t.sendSymptom}</li>
              {d.photo && <li>✓ {t.sendPhoto}</li>}
              <li>✓ {t.sendAi(pName(part))}</li>
              <li>✓ {t.sendShip}</li>
            </ul>
          </div>
          <ShopFinder port={vessel.port} t={t} geo={geo} />
        </section>
        <div className="o-cta-bar">
          <label className="o-agree">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            {t.agree}
          </label>
          <button className="o-cta" onClick={send} disabled={!agree || sending || !supabase}>
            {sending ? t.sending : t.agreeSend}
          </button>
          {sendError && <p className="o-err">{sendError}</p>}
        </div>
      </>
    )
  } else if (screen === 'booking' && req) {
    const q = req.quote
    const urgent = (req.sail ?? sail) === 'stop'
    const rec = q?.slots?.length ? recommendSlot(q.slots) : null
    const recSlot = urgent ? q?.slots?.[0] : rec?.slot
    const recWhy = urgent ? ['urgent'] : rec ? [...new Set([...rec.scored.filter((x) => x.load > rec.load).flatMap((x) => x.why), 'calm'])].filter((w) => w !== 'today') : []
    const picked = slot ?? recSlot
    body = (
      <>
        {header(SHOPS[0].name, ok ? `${pName(part)} · ${t.flow[Math.max(stage, 0)]}` : null, 'result')}
        <section className="o-result">
          <ol className="o-flow" aria-label="진행 상황">
            {t.flow.map((f, i) => (
              <li key={f} className={i < stage ? 'done' : i === stage ? 'now' : ''}>
                <span />
                {f}
              </li>
            ))}
          </ol>
          {req.pending && <p className="o-note">📵 {t.pending}</p>}
          {!req.pending && !q && (
            <div className="o-wait">
              <img src="/sarangae.webp" alt="사랑애" />
              <b>{t.waitQuote}</b>
            </div>
          )}
          {q && (
            <div className="o-card">
              <small className="o-lab">{t.shopNote}</small>
              <b className="o-big-t">{q.note || '-'}</b>
              <div className="o-rows">
                {(q.items ?? []).map((it, i) => (
                  <div key={i}>
                    <span>{it.name}</span>
                    <span>{won(it.price)}</span>
                  </div>
                ))}
                <div className="sum">
                  <span>{t.total}</span>
                  <span>{won(q.total)}</span>
                </div>
              </div>
              <small className="o-lab">{t.mayChange}</small>
            </div>
          )}
          {q?.slots?.length > 0 && !req.booking?.slot && (
            <>
              <h2 className="o-h2">{t.slots}</h2>
              <div className="o-slots">
                {q.slots.map((s) => {
                  const l = slotLabel(s, lang)
                  const lv = rec?.scored.find((x) => x.s === s)?.load ?? 0
                  return (
                    <button key={s} className={(s === picked ? 'on' : '') + (s === recSlot ? ' best' : '')} onClick={() => setSlot(s)}>
                      {s === recSlot && <i className="rec-tag">★ {t.recTitle}</i>}
                      <small>{l.day}</small>
                      <b>{l.time}</b>
                      <em className={'load l' + lv}>{t.loadLv[lv]}</em>
                    </button>
                  )
                })}
              </div>
              {recSlot && (
                <div className="o-rec">
                  <b>
                    ★ {t.recTitle} · {slotText(recSlot)}
                  </b>
                  {recWhy.map((w) => (
                    <small key={w}>· {t.recWhy[w]}</small>
                  ))}
                  <em>{t.recNote}</em>
                </div>
              )}
            </>
          )}
          {req.booking?.slot && (
            <div className="o-booked">
              ✅ {t.booked(slotText(req.booking.slot))}
              <small>{t.bookHint}</small>
            </div>
          )}
        </section>
        <div className="o-cta-bar">
          {req.status === 'done' ? (
            <button className="o-cta" onClick={() => setScreen('done')}>
              🎉 {t.repairDone} ›
            </button>
          ) : q && !req.booking?.slot ? (
            <>
              <button className="o-cta dark" onClick={book} disabled={sending || !picked}>
                {picked ? t.book(slotText(picked)) : t.slots}
              </button>
              <p className="o-mini">{t.bookHint}</p>
            </>
          ) : req.booking?.slot ? (
            <button className="o-ghost" onClick={goHome}>
              {t.home}
            </button>
          ) : (
            <p className="o-mini">{t.waitQuote}</p>
          )}
          {sendError && <p className="o-err">{sendError}</p>}
        </div>
      </>
    )
  } else if (screen === 'done') {
    const c = req?.confirm
    const hist = loadHistory(code)
    const cPart = partById(c?.part_id ?? r?.part_id)
    body = (
      <>
        {header(t.repairDone, `${SHOPS[0].name}${req?.updated_at ? ' · ' + dateLabel(req.updated_at) : ''}`)}
        <section className="o-result">
          <div className="o-done-head">
            <img src="/sarangae.webp" alt="사랑애" />
            <b>{t.repairDone}</b>
          </div>
          <div className="o-card ok">
            <div className="o-between">
              <small className="o-lab">{t.confirmed}</small>
              {c && <em className={c.match ? 'match' : 'diff'}>{c.match ? t.aiMatch : t.aiDiff}</em>}
            </div>
            <b className="o-big-t">{c?.detail || pName(cPart)}</b>
            <div className="o-rows">
              <div>
                <span>{t.replaced}</span>
                <span>{pName(cPart)}</span>
              </div>
              {c?.next_alert && (
                <div>
                  <span>{t.nextAlert}</span>
                  <span>{c.next_alert}</span>
                </div>
              )}
              <div>
                <span>{t.paid}</span>
                <span>{won(c?.total)}</span>
              </div>
            </div>
          </div>
          <h2 className="o-h2">
            {vessel.name} {t.history}
          </h2>
          <ol className="o-hist">
            {(last?.ack ? hist : [{ at: new Date().toISOString(), kind: 'shop', title: c?.detail || pName(cPart), now: true }, ...hist])
              .slice(0, 6)
              .map((h, i) => (
                <li key={i} className={h.now ? 'now' : ''}>
                  <span>{dateLabel(h.at)}</span>
                  <b>{h.title}</b>
                  <em>{h.kind === 'shop' ? t.byShop : t.bySelf}</em>
                </li>
              ))}
          </ol>
          <p className="o-mini">{t.historyNote}</p>
        </section>
        <div className="o-cta-bar">
          <button className="o-cta" onClick={ackDone}>
            {t.gotIt}
          </button>
        </div>
      </>
    )
  } else if (screen === 'precheck') {
    const items = t.precheckItems
    body = (
      <>
        {header(t.precheck, t.precheckTap(checks.length, items.length))}
        <div className="o-progress">
          <span style={{ width: (checks.length / items.length) * 100 + '%' }} />
        </div>
        <section className="o-result">
          {items.map(([label, hint], i) => {
            const on = checks.includes(i)
            return (
              <button
                key={i}
                className={'o-check' + (on ? ' on' : '')}
                aria-pressed={on}
                onClick={() => setChecks((cur) => (on ? cur.filter((x) => x !== i) : [...cur, i]))}
              >
                <span className="box">✓</span>
                <b>{label}</b>
                <small>{hint}</small>
              </button>
            )
          })}
        </section>
        <div className="o-cta-bar o-two">
          <button
            className="o-bad"
            onClick={() => {
              goHome()
              if (d.speech.supported) d.toggleMic()
              else setTyping(true)
            }}
          >
            {t.precheckBad}
          </button>
          <button className="o-cta dark" onClick={savePrecheck} disabled={checks.length === 0}>
            {t.precheckSave}
          </button>
        </div>
      </>
    )
  } else {
    body = null
  }


  return (
    <div className="vt owner2">
      {!online && <div className="offline-bar">📵 오프라인 · 저장된 화면 · 요청은 연결되면 자동 전송</div>}
      {screen === 'home' && homeHeader}
      {body}

      {/* 말하는 중 · 분석 중: 화면 전체 덮개 */}
      {(listening || d.busy) && (
        <div className="o-overlay">
          <img src="/vetali.webp" alt="" className={'o-mascot big' + (d.busy ? ' thinking' : ' talking')} />
          <b>{d.busy ? t.thinking : t.hearing}</b>
          {listening && <p className="o-live">{d.symptom || '…'}</p>}
          {listening && (
            <>
              <p className="o-mini">{t.instead}</p>
              <div className="o-chips center">
                {SAMPLES.map((s, i) => (
                  <button key={i} className={d.picked.includes(i) ? 'on' : ''} onClick={() => d.togglePick(i)}>
                    {SAMPLE_LABELS[lang]?.[i] ?? s.label}
                  </button>
                ))}
              </div>
              <button className="o-stop" onClick={d.toggleMic}>
                <span className="rec" /> {t.doneTalking}
              </button>
            </>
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
                    : sheet === 'history'
                      ? `${vessel.name} ${t.history}`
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
                {st.hold && st.hold !== st.diag && (
                  <div className="diag-row stop">
                    <span>{LIGHT_ICON.stop}</span>
                    <b>{reasonText({ kind: 'diag', diag: st.hold, held: true })}</b>
                    <small>{t.sail.stop}</small>
                  </div>
                )}
                {st.diag && (
                  <button
                    className={'diag-row ' + SAIL_LEVEL[sailOf(st.diag)]}
                    onClick={() => {
                      setSheet(null)
                      setScreen(req && !req.pending && stage >= 1 ? 'booking' : 'result')
                    }}
                  >
                    <span>{LIGHT_ICON[SAIL_LEVEL[sailOf(st.diag)]]}</span>
                    <b>{reasonText({ kind: 'diag', diag: st.diag })}</b>
                    <small>{t.sail[sailOf(st.diag)]} ›</small>
                  </button>
                )}
                <MaintCard t={t} lang={lang} code={code} bare onChange={() => setTick((n) => n + 1)} />
                <button
                  className="o-cta dark sheet-cta"
                  onClick={() => {
                    setSheet(null)
                    setChecks([])
                    setScreen('precheck')
                  }}
                >
                  ☑ {t.precheck}
                </button>
                <p className="o-mini center">{t.basis}</p>
              </>
            )}
            {sheet === 'history' && (
              <>
                {loadHistory(code).length === 0 ? (
                  <p className="o-mini">{t.noHistory}</p>
                ) : (
                  <ol className="o-hist">
                    {loadHistory(code)
                      .slice(0, 10)
                      .map((h, i) => (
                        <li key={i}>
                          <span>{dateLabel(h.at)}</span>
                          <b>{h.title}</b>
                          <em>{h.kind === 'shop' ? t.byShop : t.bySelf}</em>
                        </li>
                      ))}
                  </ol>
                )}
                <MaintCard t={t} lang={lang} code={code} bare onChange={() => setTick((n) => n + 1)} />
                {myParts.length > 0 && <MyParts parts={myParts} vessel={vessel} t={t} />}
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

// 내 배 부품 (선박 DB · KOMSA · 정비소 등록) · 다음 교체 임박 순
function MyParts({ parts, vessel, t }) {
  const e = vessel.db ?? {}
  const sorted = [...parts].sort((a, b) => (a.dday ?? 99999) - (b.dday ?? 99999))
  return (
    <section className="o-myparts">
      <h3>{t.myParts}</h3>
      {e.engine_model && (
        <p className="o-mini">
          {t.engine} · {[e.engine_model, e.engine_hp && e.engine_hp + 'hp', e.engine_year].filter(Boolean).join(' · ')}
          {e.reg_org_name ? ` · ${t.regBy(e.reg_org_name)}` : ''}
        </p>
      )}
      <ul>
        {sorted.map((p) => (
          <li key={p.part_id} className={p.level}>
            <div>
              <b>{p.label}</b>
              <small>{[p.model, p.cycle].filter((x) => x && x !== '-').join(' · ')}</small>
            </div>
            <em>{ddayText(p) ?? '-'}</em>
          </li>
        ))}
      </ul>
    </section>
  )
}

// 요청 위치 (GPS 허용 시) → part_info.location
function withLocation(info, pos) {
  if (!pos) return info
  return { ...(info ?? {}), location: pos }
}

// 해결 전 빨강 진단 (이전 기록) → { result, at } · 없으면 null
function openStop(prev) {
  if (!prev || prev.resolved) return null
  if (prev.hold) return prev.hold
  const r = prev.result
  if (r && !r.error && sailOf(r) === 'stop' && prev.req?.status !== 'done') return { result: r, at: prev.at }
  return null
}
