import { Suspense, useEffect, useRef } from 'react'
import { Vector3 } from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { BODY_ID, PART_IDS, SLOTS } from '../lib/parts'
import PlaceholderEngine from './PlaceholderEngine'
import { FittedPart, GlbModel } from './GlbModels'
import ShipHull from './ShipHull'
import { ENGINE_ORIGIN } from './shipLayout'

const RED = 0xff2a2a
const tmp = new Vector3()

// 화면 프리셋: 카메라가 바라보는 점(target)과 그 점에서 카메라까지의 거리 벡터(offset)
const VIEWS = {
  engine: { target: [ENGINE_ORIGIN[0] - 0.2, ENGINE_ORIGIN[1] + 0.4, 0], offset: [2.4, 3.0, 3.4] },
  ship: { target: [-0.3, 0.2, 0], offset: [6.5, 5, 8.5] },
}

// 로드 직후 메쉬마다 material.clone() 해서 서로 영향을 주지 않게 합니다.
// 본체 투명도: 밝은 배경에서는 조금 더 진하게
const BODY_OPACITY = { dark: 0.25, light: 0.42 }

function prepareMaterials(root) {
  root.traverse((obj) => {
    if (!obj.isMesh || obj.userData.prepared) return
    obj.material = obj.material.clone()
    obj.userData.prepared = true
    obj.userData.baseEmissive = obj.material.emissive?.getHex() ?? 0
    if (obj.name === BODY_ID) {
      obj.material.transparent = true
      obj.material.opacity = 0.25
      obj.material.depthWrite = false
    }
  })
}

function Highlighter({ rootRef, selectedId, bilgeSlot, light }) {
  // .glb 는 늦게 로드될 수 있어서 매 프레임 확인합니다 (이미 처리한 메쉬는 건너뜀).
  useFrame(({ clock }) => {
    const root = rootRef.current
    if (!root) return
    prepareMaterials(root)
    // 본체가 메쉬 여러 개로 나뉜 .glb 도 있어서 이름이 같은 메쉬 전부 적용
    const opacity = light ? BODY_OPACITY.light : BODY_OPACITY.dark
    root.traverse((obj) => {
      if (obj.isMesh && obj.name === BODY_ID) obj.material.opacity = opacity
    })

    const bilge = root.getObjectByName('part_bilge_pump')
    if (bilge && SLOTS[bilgeSlot]) bilge.position.lerp(tmp.set(...SLOTS[bilgeSlot]), 0.15)

    const pulse = (Math.sin(clock.elapsedTime * 6) + 1) / 2 // 0~1 점멸
    root.traverse((obj) => {
      if (!obj.isMesh || !obj.material.emissive) return
      if (obj.name === selectedId) {
        obj.material.emissive.setHex(RED)
        obj.material.emissiveIntensity = 0.3 + pulse * 1.5
      } else {
        obj.material.emissive.setHex(obj.userData.baseEmissive ?? 0)
        obj.material.emissiveIntensity = 1
      }
    })
  })
  return null
}

// 보기 전환(기관실/선박 전체) · 부품 선택 시 카메라를 부드럽게 이동합니다.
// 세로로 긴 모바일 화면에서는 좌우가 좁으니 자동으로 조금 더 멀리서 봅니다.
function CameraRig({ rootRef, selectedId, view }) {
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls)
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height))
  const goal = useRef(null)

  useEffect(() => {
    if (!controls) return
    const stop = () => (goal.current = null) // 사용자가 손으로 돌리면 자동 이동 중단
    controls.addEventListener('start', stop)
    return () => controls.removeEventListener('start', stop)
  }, [controls])

  useEffect(() => {
    const v = VIEWS[view]
    const k = aspect < 1 ? Math.pow(1 / aspect, 0.85) : 1
    const target = new Vector3(...v.target)
    goal.current = { target, pos: target.clone().add(new Vector3(...v.offset).multiplyScalar(k)) }
  }, [view, aspect])

  useEffect(() => {
    if (view !== 'engine' || !controls) return
    const obj = rootRef.current?.getObjectByName(selectedId)
    if (!obj) return
    // 선택 부품 쪽으로 화면을 살짝 이동(시점 각도는 유지)
    const center = new Vector3(...VIEWS.engine.target)
    const target = obj.getWorldPosition(new Vector3()).lerp(center, 0.4)
    const base = goal.current?.target ?? controls.target
    const pos = (goal.current?.pos ?? camera.position).clone().add(target.clone().sub(base))
    goal.current = { target, pos }
  }, [selectedId]) // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(() => {
    const g = goal.current
    if (!g || !controls) return
    controls.target.lerp(g.target, 0.12)
    camera.position.lerp(g.pos, 0.12)
    controls.update()
    if (camera.position.distanceTo(g.pos) < 0.01 && controls.target.distanceTo(g.target) < 0.01) goal.current = null
  })
  return null
}

export default function EngineScene({ source, selectedId, bilgeSlot, view, onPick, light, onReport }) {
  const rootRef = useRef()

  // 3D 화면에서 부품을 탭하면 선택 (반투명 본체 뒤에 있는 부품도 골라냄)
  function handleClick(e) {
    const hit = e.intersections.find((i) => PART_IDS.includes(i.object.name))
    if (!hit) return
    e.stopPropagation()
    onPick?.(hit.object.name)
  }

  return (
    <>
      <ShipHull overview={view === 'ship'} light={light} />
      <group ref={rootRef} position={ENGINE_ORIGIN} onClick={handleClick}>
        {source?.kind === 'glb' ? (
          <Suspense fallback={null}>
            <GlbModel url={source.url} onReport={onReport} />
          </Suspense>
        ) : (
          <PlaceholderEngine light={light} />
        )}
        {source?.kind === 'test' &&
          source.models.map((m) => (
            <Suspense key={m.url} fallback={null}>
              <FittedPart url={m.url} id={m.id} rootRef={rootRef} onFit={(r) => onReport?.({ kind: 'test', ...r })} />
            </Suspense>
          ))}
      </group>
      <Highlighter rootRef={rootRef} selectedId={selectedId} bilgeSlot={bilgeSlot} light={light} />
      <CameraRig rootRef={rootRef} selectedId={selectedId} view={view} />
    </>
  )
}
