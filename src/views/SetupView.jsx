import { useState } from 'react'
import Viewer from '../components/Viewer'
import SymptomCard from '../components/SymptomCard'
import ResultCard from '../components/ResultCard'
import PartPicker from '../components/PartPicker'
import TopNav from '../components/TopNav'
import { useDiagnosis } from '../hooks/useDiagnosis'
import { SEVERITY, SLOTS, SLOT_LABELS } from '../lib/parts'

// 개발용 AI 테스트 뷰 (/setup) (다크): 원본 JSON · 부품 전체 · 빌지 펌프 위치 설정
export default function SetupView() {
  const [selectedId, setSelectedId] = useState('part_water_pump')
  const [bilgeSlot, setBilgeSlot] = useState('bottom_right')
  const [view, setView] = useState('engine')

  const d = useDiagnosis((json) => {
    setSelectedId(json.part_id)
    setView('engine')
  })
  const r = d.result
  const sev = r && !r.error && r.part_id === selectedId ? SEVERITY[r.severity] : null

  function pick(id) {
    setSelectedId(id)
    setView('engine')
  }

  return (
    <div className="app pro">
      <TopNav title="AI 진단 테스트 (개발용)" />
      <Viewer selectedId={selectedId} bilgeSlot={bilgeSlot} view={view} setView={setView} onPick={pick} sev={sev} />
      <section className="panel">
        <SymptomCard d={d} />
        <ResultCard result={r} showJson />
        <div className="card">
          <h2>부품 직접 선택</h2>
          <PartPicker selectedId={selectedId} onPick={pick} />
        </div>
        <div className="card">
          <h2>빌지 펌프 위치</h2>
          <div className="chips grid2">
            {Object.keys(SLOTS).map((s) => (
              <button
                key={s}
                className={s === bilgeSlot ? 'on' : ''}
                onClick={() => {
                  setBilgeSlot(s)
                  pick('part_bilge_pump')
                }}
              >
                {SLOT_LABELS[s]}
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
