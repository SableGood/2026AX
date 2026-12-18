import { useEffect, useState } from 'react'
import Viewer from '../components/Viewer'
import ResultCard from '../components/ResultCard'
import TopNav from '../components/TopNav'
import { partById, SEVERITY } from '../lib/parts'
import { listRequests, setStatus, subscribeRequests, STATUS } from '../lib/requests'
import { supabase } from '../lib/supabase'

const fmt = (t) => new Date(t).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })

// 정비소 PC 뷰 (다크): 선주 의뢰 실시간 수신 → 3D 부품 강조 · 접수 처리
export default function ShopView() {
  const [rows, setRows] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [view, setView] = useState('engine')
  const [error, setError] = useState(null)
  const [flash, setFlash] = useState(null) // 방금 들어온 의뢰 id

  useEffect(() => {
    let alive = true
    listRequests()
      .then((data) => {
        if (!alive) return
        setRows(data)
        setActiveId((cur) => cur ?? data[0]?.id ?? null)
      })
      .catch((e) => setError(e.message))
    const off = subscribeRequests((p) => {
      if (p.eventType === 'INSERT') {
        setRows((cur) => [p.new, ...cur.filter((r) => r.id !== p.new.id)])
        setActiveId(p.new.id) // 새 의뢰 자동 선택 → 3D 강조
        setFlash(p.new.id)
        setView('engine')
      } else if (p.eventType === 'UPDATE') {
        setRows((cur) => cur.map((r) => (r.id === p.new.id ? { ...r, ...p.new } : r)))
      }
    })
    return () => {
      alive = false
      off()
    }
  }, [])

  useEffect(() => {
    if (!flash) return
    const t = setTimeout(() => setFlash(null), 6000)
    return () => clearTimeout(t)
  }, [flash])

  const active = rows.find((r) => r.id === activeId)
  const sev = active ? SEVERITY[active.severity] : null

  async function changeStatus(status) {
    try {
      await setStatus(active.id, status)
      setRows((cur) => cur.map((r) => (r.id === active.id ? { ...r, status } : r)))
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <div className="app pro shop light staff">
      <TopNav title="정비소 의뢰 수신" />
      <Viewer selectedId={active?.part_id} view={view} setView={setView} onPick={() => {}} sev={sev} hint={false} light />
      <section className="panel">
        {!supabase && <p className="note warn">DB 미연결 · VITE_SUPABASE_URL / KEY 확인</p>}
        {error && <p className="note warn">{error}</p>}
        {flash && <div className="toast">🔔 새 의뢰 도착</div>}

        <div className="card">
          <h2>의뢰 목록 · 실시간 ({rows.length})</h2>
          {rows.length === 0 && <p className="note">아직 의뢰 없음 · 선주 화면에서 '정비소 견적 요청'</p>}
          <ul className="req-list">
            {rows.map((r) => (
              <li key={r.id}>
                <button className={(r.id === activeId ? 'on ' : '') + (r.id === flash ? 'flash' : '')} onClick={() => setActiveId(r.id)}>
                  <span className="badge" style={{ background: STATUS[r.status]?.color }}>{STATUS[r.status]?.label}</span>
                  <b>{r.vessel_name}</b>
                  <span className="req-part">{partById(r.part_id)?.label ?? r.part_id}</span>
                  <small>{fmt(r.created_at)}</small>
                </button>
              </li>
            ))}
          </ul>
        </div>

        {active && (
          <ResultCard result={active}>
            <div className="block">
              <h3>📝 선주 증상</h3>
              <p>{active.symptom || '(없음)'}</p>
              {active.photo_thumb && <img className="thumb" src={active.photo_thumb} alt="선주 첨부 사진" />}
            </div>
            <div className="status-actions">
              <button className={active.status === 'accepted' ? 'on' : ''} onClick={() => changeStatus('accepted')}>
                접수
              </button>
              <button className={active.status === 'done' ? 'on' : ''} onClick={() => changeStatus('done')}>
                수리 완료
              </button>
            </div>
          </ResultCard>
        )}
      </section>
    </div>
  )
}
