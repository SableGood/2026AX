import { useEffect, useRef, useState } from 'react'
import Viewer from '../components/Viewer'
import SymptomCard from '../components/SymptomCard'
import ResultCard from '../components/ResultCard'
import PartPicker from '../components/PartPicker'
import { useDiagnosis } from '../hooks/useDiagnosis'
import { SEVERITY } from '../lib/parts'
import { sendRepairRequest, subscribeRequests, STATUS } from '../lib/requests'
import { makeThumb } from '../lib/image'
import { supabase } from '../lib/supabase'

const VESSEL = '샘플호' // 대회 전: 더미 선박명

// 선주 모바일 뷰: 밝은 고대비 기본 · 다크 전환 · 원본 JSON/빌지 위치 숨김 · 전문 부품 버튼 접기
export default function OwnerView({ dark, toggleTheme }) {
  const [selectedId, setSelectedId] = useState('part_water_pump')
  const [view, setView] = useState('engine')
  const [req, setReq] = useState(null) // 보낸 의뢰 { id, status }
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState(null)
  const resultRef = useRef(null)

  const d = useDiagnosis((json) => {
    setSelectedId(json.part_id)
    setView('engine')
    setReq(null)
    setSendError(null)
  })
  const r = d.result
  const sev = r && !r.error && r.part_id === selectedId ? SEVERITY[r.severity] : null

  // 진단 결과가 나오면 결과 카드로 스크롤
  useEffect(() => {
    if (r) resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [r])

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
    try {
      const thumb = d.photo ? await makeThumb(d.photo.dataUrl) : null
      const row = await sendRepairRequest({ vessel: VESSEL, symptom: d.symptom, result: r, thumb })
      setReq({ id: row.id, status: row.status })
    } catch (e) {
      setSendError(e.message)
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
      <header className="topbar">
        <h1>⚓ 우리 배 엔진 진단</h1>
        <button className="theme" onClick={toggleTheme} aria-label="화면 밝기 전환">
          {dark ? '☀️ 밝게' : '🌙 어둡게'}
        </button>
      </header>

      <Viewer selectedId={selectedId} view={view} setView={setView} onPick={pick} sev={sev} light={!dark} hint={false} />

      <section className="panel">
        <SymptomCard d={d} friendly />

        <div ref={resultRef} />
        <ResultCard result={r}>
          {r && !r.error && (
            <div className="send">
              {req ? (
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

        <p className="footer-links">
          <a href="#/shop">정비소 화면</a> · <a href="#/setup">점검원 설정</a>
        </p>
      </section>
    </div>
  )
}
