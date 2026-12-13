// Blender .glb 로더
// - GlbModel: 엔진 .glb 1개를 그대로 로드. 메쉬 이름을 부품 ID로 정리하고 일치 결과를 보고
// - FittedPart: 테스트용. .glb 1개를 부품 ID 하나에 연결해 코드 더미의 같은 부품 자리에 맞춰 넣음
import { useLayoutEffect, useMemo } from 'react'
import { Box3, Group, Mesh, Vector3 } from 'three'
import { useGLTF } from '@react-three/drei'
import { BODY_ID, PART_IDS } from '../lib/parts'

const KNOWN = new Set([BODY_ID, ...PART_IDS])

// Blender 이름 → 부품 ID
// three.js 는 'part_x.001' 을 'part_x001' 로 바꿔 읽음 → 끝의 번호 3자리는 떼고 비교
function toPartId(name) {
  if (!name) return null
  if (KNOWN.has(name)) return name
  const base = name.replace(/[._]?\d{3}$/, '')
  return KNOWN.has(base) ? base : null
}

// 메쉬 이름 정리: 자기 이름이나 부모(Blender 오브젝트) 이름이 부품 ID면 그 ID로 통일
// (재질이 여러 개인 오브젝트는 three.js 에서 'Cube_1' 같은 자식 메쉬로 쪼개지기 때문)
function normalizeNames(scene) {
  const meshes = []
  scene.traverse((o) => {
    if (!o.isMesh) return
    const original = o.name
    let id = null
    for (let p = o; p && p !== scene.parent && !id; p = p.parent) id = toPartId(p.name)
    if (id) o.name = id
    meshes.push({ original, id })
  })
  return meshes
}

function summarize(meshes) {
  const matched = [...new Set(meshes.map((m) => m.id).filter(Boolean))]
  const unknown = [...new Set(meshes.filter((m) => !m.id).map((m) => m.original || '(이름 없음)'))]
  const missing = [...KNOWN].filter((id) => !matched.includes(id))
  return { meshCount: meshes.length, matched, unknown, missing }
}

export function GlbModel({ url, onReport }) {
  const { scene } = useGLTF(url)
  const meshes = useMemo(() => normalizeNames(scene), [scene])
  useLayoutEffect(() => {
    const r = summarize(meshes)
    console.info('[GLB]', url, r)
    onReport?.({ kind: 'glb', url, ...r })
  }, [meshes, url]) // eslint-disable-line react-hooks/exhaustive-deps
  return <primitive object={scene} />
}

// .glb 안의 메쉬를 모두 한 덩어리로 모아 중심을 원점에 둔 Group 생성 (크기는 원본 그대로)
function bakeToGroup(scene, id) {
  scene.updateMatrixWorld(true)
  const group = new Group()
  group.name = id
  const box = new Box3()
  scene.traverse((o) => {
    if (!o.isMesh) return
    const g = o.geometry.clone()
    g.applyMatrix4(o.matrixWorld) // Blender 위치·회전·크기를 형상에 굽기
    const m = new Mesh(g, o.material)
    m.name = id
    m.userData.glb = true
    group.add(m)
    g.computeBoundingBox()
    box.union(g.boundingBox)
  })
  const center = box.getCenter(new Vector3())
  const size = box.getSize(new Vector3())
  group.children.forEach((m) => m.geometry.translate(-center.x, -center.y, -center.z))
  return { group, size }
}

export function FittedPart({ url, id, rootRef, onFit }) {
  const { scene } = useGLTF(url)
  const { group, size } = useMemo(() => bakeToGroup(scene, id), [scene, id])

  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    // 코드 더미에서 같은 이름 부품을 찾아 그 자리·크기에 맞추고 더미는 숨김
    const holders = []
    root.traverse((o) => {
      if (o.isMesh && o.name === id && !o.userData.glb) holders.push(o)
    })
    root.updateMatrixWorld(true)
    const box = new Box3()
    holders.forEach((h) => box.expandByObject(h))
    if (!box.isEmpty()) {
      box.applyMatrix4(root.matrixWorld.clone().invert())
      const t = box.getSize(new Vector3())
      const s = Math.min(t.x / size.x || 1, t.y / size.y || 1, t.z / size.z || 1)
      group.scale.setScalar(s)
      group.position.copy(box.getCenter(new Vector3()))
    }
    holders.forEach((h) => {
      h.visible = false
      h.name = `${id}__placeholder`
      h.raycast = () => {}
    })
    onFit?.({ url, id, original: [size.x, size.y, size.z], scale: group.scale.x })
  }, [group]) // eslint-disable-line react-hooks/exhaustive-deps

  return <primitive object={group} />
}
