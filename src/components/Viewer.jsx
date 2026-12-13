import { useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import EngineScene from '../three/EngineScene'
import { partById } from '../lib/parts'
import { MODEL_SOURCE } from '../lib/models'

// 3D 모델 소스(코드 더미 / 완성 .glb / 테스트 .glb)는 src/lib/models.js 에서 선택

// 3D 화면 + 선택 부품 태그 + 기관실/선박 전체 전환
export default function Viewer({ selectedId, bilgeSlot = 'bottom_right', view, setView, onPick, sev, light, hint = true }) {
  const selected = partById(selectedId)
  const note = useModelNote()
  return (
    <main className="viewer">
      <Canvas camera={{ position: [1, 1.5, 4], fov: 45 }} dpr={[1, 2]}>
        <color attach="background" args={[light ? '#d3dde8' : '#0d1520']} />
        <hemisphereLight args={['#ffffff', '#3a4654', light ? 0.8 : 0.9]} />
        <directionalLight position={[5, 8, 5]} intensity={light ? 1.6 : 1.3} />
        <EngineScene source={MODEL_SOURCE} onReport={note.report} selectedId={selectedId} bilgeSlot={bilgeSlot} view={view} onPick={onPick} light={light} />
        <OrbitControls makeDefault enablePan={false} minDistance={1.2} maxDistance={30} />
      </Canvas>

      {selected && (
        <div className="tag">
          <span className="blink" />
          <b>{selected.label}</b>
          <small>{selected.system}</small>
          {sev && <em style={{ background: sev.color }}>{sev.label}</em>}
        </div>
      )}
      <div className="views">
        <button className={view === 'engine' ? 'on' : ''} onClick={() => setView('engine')}>
          기관실
        </button>
        <button className={view === 'ship' ? 'on' : ''} onClick={() => setView('ship')}>
          선박 전체
        </button>
      </div>
      {note.text && <p className="model-note">{note.text}</p>}
      {hint && <p className="hint">드래그 회전 · 핀치 확대 · 부품 탭</p>}
    </main>
  )
}

// .glb 로드 결과를 3D 화면 구석에 작게 표시 (코드 더미일 때는 표시 안 함)
function useModelNote() {
  const [items, setItems] = useState({})
  const report = (r) => setItems((prev) => ({ ...prev, [r.url]: r }))
  const list = Object.values(items)
  let text = ''
  if (MODEL_SOURCE.kind === 'test') {
    text = `테스트 .glb ${list.length}/${MODEL_SOURCE.models.length}개 로드`
  } else if (list[0]) {
    const r = list[0]
    text = `GLB 메쉬 ${r.meshCount}개 · 부품 ID 일치 ${r.matched.length}개`
    if (r.unknown.length) text += ` · 이름 불일치: ${r.unknown.slice(0, 4).join(', ')}${r.unknown.length > 4 ? ' …' : ''}`
  } else if (MODEL_SOURCE.kind === 'glb') {
    text = 'GLB 불러오는 중…'
  }
  return { text, report }
}
