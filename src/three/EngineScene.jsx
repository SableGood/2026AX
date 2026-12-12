import { Suspense, useRef } from 'react'
import { Vector3 } from 'three'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { BODY_ID, SLOTS } from '../lib/parts'
import PlaceholderEngine from './PlaceholderEngine'

const RED = 0xff2a2a
const tmp = new Vector3()

// 로드 직후 메쉬마다 material.clone() 해서 서로 영향을 주지 않게 합니다.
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

function Highlighter({ rootRef, selectedId, bilgeSlot }) {
  // .glb 는 늦게 로드될 수 있어서 매 프레임 확인합니다 (이미 처리한 메쉬는 건너뜀).
  useFrame(({ clock }) => {
    const root = rootRef.current
    if (!root) return
    prepareMaterials(root)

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

function GlbModel({ url }) {
  const { scene } = useGLTF(url)
  return <primitive object={scene} />
}

export default function EngineScene({ glbUrl, selectedId, bilgeSlot }) {
  const rootRef = useRef()
  return (
    <group ref={rootRef}>
      {glbUrl ? (
        <Suspense fallback={null}>
          <GlbModel url={glbUrl} />
        </Suspense>
      ) : (
        <PlaceholderEngine />
      )}
      <Highlighter rootRef={rootRef} selectedId={selectedId} bilgeSlot={bilgeSlot} />
    </group>
  )
}
