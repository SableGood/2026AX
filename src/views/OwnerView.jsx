import { useEffect, useRef, useState } from 'react'
import Viewer from '../components/Viewer'
import SymptomCard from '../components/SymptomCard'
import ResultCard from '../components/ResultCard'
import PartPicker from '../components/PartPicker'
import ViewTabs from '../components/ViewTabs'
import { useDiagnosis } from '../hooks/useDiagnosis'
import { SEVERITY } from '../lib/parts'
import { sendRepairRequest, subscribeRequests, STATUS } from '../lib/requests'
import { makeThumb } from '../lib/image'
import { supabase } from '../lib/supabase'
import { useOnline } from '../hooks/useOnline'
import { isNetworkError, loadLast, loadPending, saveLast, savePending, timeLabel } from '../lib/offline'

const VESSEL = '샘플호' // 대회 전: 더미 선박명

// 선주 모바일 뷰: 밝은 고대비 기본 · 다크 전환 · 원본 JSON/빌지 위치 숨김 · 전문 부품 버튼 접기
export default function OwnerView({ dark, toggleTheme }) {
  const online = useOnline()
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
  )
  const r = d.result
  const sev = r && !r.error && r.part_id === selectedId ? SEVERITY[r.severity] : null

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
      payload = { vessel: VESSEL, symptom: d.fullText || last?.symptom, result: r, thumb }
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

  return (
    <div className={dark ? 'app owner' : 'app owner light'}>
      <ViewTabs />
      <header className="topbar">
        <h1 className="brand"><img src="/logo.svg" alt="" className="logo" />배탈방지위원회</h1>
        <button className="theme" onClick={toggleTheme} aria-label="화면 밝기 전환">
          {dark ? '☀️ 밝게' : '🌙 어둡게'}
        </button>
      </header>

      <Viewer selectedId={selectedId} view={view} setView={setView} onPick={pick} sev={sev} light={!dark} hint={false} />

      <section className="panel">
        <SymptomCard d={d} friendly />

        <div ref={resultRef} />
        {r && !r.error && r === restored && savedAt && (
          <p className="note saved-note">🗂 마지막 진단 · {timeLabel(savedAt)} (기기에 저장됨)</p>
        )}
        <ResultCard result={r}>
          {r && !r.error && (
            <div className="send">
              {req?.pending ? (
                <p className="sent" style={{ borderColor: '#8a94a6' }}>
                  📵 의뢰 보관 중 · 인터넷 연결되면 자동 전송
                </p>
              ) : req ? (
                <p className="sent" style={{ borderColor: STATUS[req.status]?.color }}>
                  {req.status === 'new' && '✅ 정비소에 보냄 · 확인 기다리는 중'}
                  {req.status === 'accepted' && '🛠 정비소 접수 완료 · 연락 예정'}
                  {req.status === 'done' && '🎉 수리 완료'}
                </p>
              ) : (
                <button className="primary request" onClick={send} disabled={sending || !supabase}>
                  {sending ? '보내는 중…' : supabase ? '📨 정비소 의뢰하기' : '정비소 연결 안 됨'}
                </button>
              )}
              {sendError && <p className="note warn">{sendError}</p>}
            </div>
          )}
        </ResultCard>

        <details className="card fold">
          <summary>부품 직접 고르기 (전문가용)</summary>
          <PartPicker selectedId={selectedId} onPick={pick} />
        </details>
      </section>
    </div>
  )
}
