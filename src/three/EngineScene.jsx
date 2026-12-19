import { Suspense, useEffect, useRef } from 'react'
import { Box3, Vector3 } from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { BODY_ID, PART_IDS, SLOTS } from '../lib/parts'
import PlaceholderEngine from './PlaceholderEngine'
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
    const body = root.getObjectByName(BODY_ID)
    if (body?.material) body.material.opacity = light ? BODY_OPACITY.light : BODY_OPACITY.dark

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
// zoom: 선택 부품 가까이 (선박 정보 등록 · AI 3D 형태 미리보기)
function CameraRig({ rootRef, selectedId, view, zoom }) {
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
    if (zoom) {
      obj.updateWorldMatrix(true, true)
      const box = new Box3().setFromObject(obj)
      const size = box.getSize(new Vector3()).length()
      const target = box.getCenter(new Vector3())
      const dir = new Vector3(...VIEWS.engine.offset).normalize()
      goal.current = { target, pos: target.clone().add(dir.multiplyScalar(Math.max(0.9, size * 2.6))) }
      return
    }
    // 선택 부품 쪽으로 화면을 살짝 이동(시점 각도는 유지)
    const center = new Vector3(...VIEWS.engine.target)
    const target = obj.getWorldPosition(new Vector3()).lerp(center, 0.4)
    const base = goal.current?.target ?? controls.target
    const pos = (goal.current?.pos ?? camera.position).clone().add(target.clone().sub(base))
    goal.current = { target, pos }
  }, [selectedId, zoom && view, zoom && aspect, zoom && controls]) // eslint-disable-line react-hooks/exhaustive-deps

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

function GlbModel({ url }) {
  const { scene } = useGLTF(url)
  return <primitive object={scene} />
}

// custom: AI 생성 부품 형태 { part_id: geometry } (없으면 기본 형태)
export default function EngineScene({ glbUrl, selectedId, bilgeSlot, view, onPick, light, custom, zoom }) {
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
        {glbUrl ? (
          <Suspense fallback={null}>
            <GlbModel url={glbUrl} />
          </Suspense>
        ) : (
          <PlaceholderEngine light={light} custom={custom} />
        )}
      </group>
      <Highlighter rootRef={rootRef} selectedId={selectedId} bilgeSlot={bilgeSlot} light={light} />
      <CameraRig rootRef={rootRef} selectedId={selectedId} view={view} zoom={zoom} />
    </>
  )
}
