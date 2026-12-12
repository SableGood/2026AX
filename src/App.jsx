import { useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, Grid } from '@react-three/drei'
import EngineScene from './three/EngineScene'
import { PARTS, SLOTS } from './lib/parts'
import { analyzeSymptom, geminiReady, GEMINI_MODEL } from './lib/gemini'
import { supabase } from './lib/supabase'

// Blender 에서 내보낸 파일을 public/models/engine.glb 로 넣고 아래 값을 '/models/engine.glb' 로 바꾸세요.
const GLB_URL = null

const SAMPLES = [
  '엔진 온도가 계속 올라가고 냉각수 배출구에서 물이 약하게 나와요',
  '시동은 걸리는데 출력이 떨어지고 검은 연기가 나요',
  '기관실 바닥에 물이 차오르는데 밖으로 안 빠져요',
]

export default function App() {
  const [selectedId, setSelectedId] = useState('part_water_pump')
  const [bilgeSlot, setBilgeSlot] = useState('bottom_right')
  const [symptom, setSymptom] = useState(SAMPLES[0])
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)

  async function runAi() {
    setBusy(true)
    setResult(null)
    try {
      const json = await analyzeSymptom(symptom)
      setResult(json)
      setSelectedId(json.part_id)
    } catch (e) {
      setResult({ error: e.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="app">
      <aside className="panel">
        <h1>기관실 3D PoC</h1>
        <p className="status">
          Supabase {supabase ? '✅' : '⚪ (키 없음)'} · Gemini {geminiReady ? `✅ (${GEMINI_MODEL})` : '⚪ (키 없음)'}
        </p>

        <h2>하이라이트 부품</h2>
        <div className="buttons">
          {PARTS.map((p) => (
            <button
              key={p.id}
              className={p.id === selectedId ? 'on' : ''}
              onClick={() => setSelectedId(p.id)}
              title={p.id}
            >
              {p.label}
            </button>
          ))}
        </div>

        <h2>빌지 펌프 슬롯</h2>
        <div className="buttons">
          {Object.keys(SLOTS).map((s) => (
            <button key={s} className={s === bilgeSlot ? 'on' : ''} onClick={() => setBilgeSlot(s)}>
              {s}
            </button>
          ))}
        </div>

        <h2>증상 → AI 고정 JSON</h2>
        <div className="buttons">
          {SAMPLES.map((s, i) => (
            <button key={i} onClick={() => setSymptom(s)}>
              예시 {i + 1}
            </button>
          ))}
        </div>
        <textarea value={symptom} onChange={(e) => setSymptom(e.target.value)} rows={3} />
        <button className="primary" onClick={runAi} disabled={!geminiReady || busy}>
          {busy ? '분석 중…' : 'Gemini로 분석'}
        </button>
        {result && <pre>{JSON.stringify(result, null, 2)}</pre>}
      </aside>

      <main className="viewer">
        <Canvas camera={{ position: [4, 3, 5], fov: 45 }}>
          <color attach="background" args={['#10161f']} />
          <ambientLight intensity={0.6} />
          <directionalLight position={[5, 8, 5]} intensity={1.2} />
          <EngineScene glbUrl={GLB_URL} selectedId={selectedId} bilgeSlot={bilgeSlot} />
          <Grid position={[0, -0.85, 0]} args={[10, 10]} cellColor="#2a3442" sectionColor="#3c4a5c" />
          <OrbitControls makeDefault />
        </Canvas>
      </main>
    </div>
  )
}
