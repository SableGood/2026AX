import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import EngineScene from '../three/EngineScene'
import { partById } from '../lib/parts'
import { useCustomGeometries } from '../lib/customShapes'

// Blender 에서 내보낸 파일을 public/models/engine.glb 로 넣고 아래 값을 '/models/engine.glb' 로 바꾸기
// (엔진 바닥 중심을 원점으로 모델링하면 선체 안 기관실 위치에 자동 배치)
export const GLB_URL = null

// 3D 화면 + 선택 부품 태그 + 기관실/선박 전체 전환
// labels · partName: 선주 화면 다국어 (없으면 한국어)
// 배경: 캔버스는 투명, 뒤에 은은한 세로 그라데이션 (단색보다 깊이감 · 3D 부품이 잘 보임)
const BG = {
  compact: 'linear-gradient(180deg, #f6fbfc 0%, #e2f0f3 100%)',
  light: 'radial-gradient(120% 90% at 50% 30%, #f7fafc 0%, #e4ecf3 60%, #d3dfea 100%)',
  dark: 'radial-gradient(120% 90% at 50% 30%, #1a2a3b 0%, #0f1a27 60%, #0a121b 100%)',
}

// vessel: 선박 코드 → 그 배에 등록된 AI 부품 형태 적용 · shapeOverride: 등록 화면 미리보기용
export default function Viewer({ vessel, shapeOverride, zoom, selectedId, bilgeSlot = 'bottom_right', view, setView, onPick, sev, light, hint = true, labels, partName, compact }) {
  // compact: 작은 카드용 (태그 · 기관실/선박 전환 숨김)
  const selected = partById(selectedId)
  const custom = useCustomGeometries(vessel, shapeOverride)
  return (
    <main className={'viewer' + (compact ? ' compact' : '')} style={{ background: BG[compact ? 'compact' : light ? 'light' : 'dark'] }}>
      <Canvas camera={{ position: [1, 1.5, 4], fov: 45 }} dpr={[1, 2]} gl={{ alpha: true }}>
        <hemisphereLight args={['#ffffff', '#3a4654', light ? 0.8 : 0.9]} />
        <directionalLight position={[5, 8, 5]} intensity={light ? 1.6 : 1.3} />
        <EngineScene glbUrl={GLB_URL} selectedId={selectedId} bilgeSlot={bilgeSlot} view={view} onPick={onPick} light={light} custom={custom} zoom={zoom} />
        <OrbitControls makeDefault enablePan={false} minDistance={1.2} maxDistance={30} />
      </Canvas>

      {selected && !compact && (
        <div className="tag">
          <span className="blink" />
          <b>{partName ? partName(selected) : selected.label}</b>
          {!partName && <small>{selected.system}</small>}
          {sev && <em style={{ background: sev.color }}>{sev.label}</em>}
        </div>
      )}
      {!compact && (
        <div className="views">
        <button className={view === 'engine' ? 'on' : ''} onClick={() => setView('engine')}>
          {labels?.engine ?? '기관실'}
        </button>
        <button className={view === 'ship' ? 'on' : ''} onClick={() => setView('ship')}>
          {labels?.ship ?? '선박 전체'}
        </button>
        </div>
      )}
      {hint && <p className="hint">드래그 회전 · 핀치 확대 · 부품 탭</p>}
    </main>
  )
}
