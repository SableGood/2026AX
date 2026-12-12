// 코드로 만든 반투명 선체 (해커톤 전 PoC용 더미 형상).
// 실제 Blender 모델이 나오면 이 컴포넌트를 .glb 선체로 바꾸면 됩니다.
import { useMemo } from 'react'
import { BufferGeometry, DoubleSide, Float32BufferAttribute } from 'three'
import { Edges, Html, Line } from '@react-three/drei'
import {
  BOW_X,
  ENGINE_ORIGIN,
  ENGINE_ROOM,
  GEAR_OUTPUT_LOCAL,
  PROPELLER,
  STERN_X,
  WATERLINE_Y,
  WHEELHOUSE,
  hullPoint,
  keelY,
  sheerY,
  toShip,
} from './shipLayout'
import { Rod } from './primitives'

const NX = 56 // 길이 방향 분할
const NT = 28 // 단면 방향 분할

const xAt = (i) => STERN_X + ((BOW_X - STERN_X) * i) / NX
const tAt = (j) => -1 + (2 * j) / NT

function buildHull() {
  const pos = []
  const idx = []
  for (let i = 0; i <= NX; i++) for (let j = 0; j <= NT; j++) pos.push(...hullPoint(xAt(i), tAt(j)))
  for (let i = 0; i < NX; i++)
    for (let j = 0; j < NT; j++) {
      const a = i * (NT + 1) + j
      const b = a + NT + 1
      idx.push(a, b, a + 1, b, b + 1, a + 1)
    }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

// x 위치의 선체 단면을 꽉 채운 판 (트랜섬, 격벽)
function buildSection(x, topY) {
  const pts = []
  for (let j = 0; j <= NT; j++) pts.push(hullPoint(x, tAt(j)))
  const top = topY ?? sheerY(x)
  pts[0][1] = Math.min(pts[0][1], top)
  pts[NT][1] = Math.min(pts[NT][1], top)
  const c = [x, (keelY(x) + top) / 2, 0]
  const pos = []
  for (let j = 0; j < NT; j++) pos.push(...c, ...pts[j], ...pts[j + 1])
  pos.push(...c, ...pts[NT], ...pts[0])
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  return g
}

function linePoints(fn, n = 60) {
  return Array.from({ length: n + 1 }, (_, i) => fn(STERN_X + ((BOW_X - STERN_X) * i) / n))
}

// overview: 선박 전체 보기일 때만 조타실·'기관실' 라벨 표시 (기관실 보기에서는 시야를 가려서 숨김)
export default function ShipHull({ overview }) {
  const hull = useMemo(() => buildHull(), [])
  const transom = useMemo(() => buildSection(STERN_X), [])
  const aftBulkhead = useMemo(() => buildSection(ENGINE_ROOM.aftX, 0.95), [])
  const foreBulkhead = useMemo(() => buildSection(ENGINE_ROOM.foreX, 0.95), [])
  const lines = useMemo(() => {
    const sheerPort = linePoints((x) => hullPoint(x, -1))
    const sheerStbd = linePoints((x) => hullPoint(x, 1))
    const keel = linePoints((x) => hullPoint(x, 0))
    const ribs = []
    for (let x = STERN_X + 1; x < BOW_X - 0.4; x += 1.2)
      ribs.push(Array.from({ length: NT + 1 }, (_, j) => hullPoint(x, tAt(j))))
    const transomLine = Array.from({ length: NT + 1 }, (_, j) => hullPoint(STERN_X, tAt(j)))
    transomLine.push(transomLine[0])
    return { sheerPort, sheerStbd, keel, ribs, transomLine }
  }, [])

  const roomLen = ENGINE_ROOM.foreX - ENGINE_ROOM.aftX
  const roomMidX = (ENGINE_ROOM.foreX + ENGINE_ROOM.aftX) / 2
  const wh = WHEELHOUSE
  const shaftStart = toShip(GEAR_OUTPUT_LOCAL)

  return (
    <group>
      {/* 선체 외판 */}
      <mesh geometry={hull} renderOrder={1}>
        <meshStandardMaterial color="#9fc4e8" transparent opacity={0.12} side={DoubleSide} depthWrite={false} />
      </mesh>
      <mesh geometry={transom} renderOrder={1}>
        <meshStandardMaterial color="#9fc4e8" transparent opacity={0.12} side={DoubleSide} depthWrite={false} />
      </mesh>
      <Line points={lines.sheerPort} color="#cfe3f7" lineWidth={1.6} />
      <Line points={lines.sheerStbd} color="#cfe3f7" lineWidth={1.6} />
      <Line points={lines.keel} color="#7d9bb8" lineWidth={1.2} />
      <Line points={lines.transomLine} color="#cfe3f7" lineWidth={1.2} />
      {lines.ribs.map((r, i) => (
        <Line key={i} points={r} color="#5d7894" lineWidth={0.7} transparent opacity={0.6} />
      ))}

      {/* 기관실 앞뒤 격벽 (살짝 파란색) */}
      <mesh geometry={aftBulkhead} renderOrder={2}>
        <meshStandardMaterial color="#3d8bff" transparent opacity={0.1} side={DoubleSide} depthWrite={false} />
      </mesh>
      <mesh geometry={foreBulkhead} renderOrder={2}>
        <meshStandardMaterial color="#3d8bff" transparent opacity={0.1} side={DoubleSide} depthWrite={false} />
      </mesh>

      {/* 기관실 바닥판(그레이팅) */}
      <mesh position={[roomMidX + 0.2, ENGINE_ORIGIN[1] - 0.01, 0]} renderOrder={2}>
        <boxGeometry args={[roomLen - 0.6, 0.02, 1.5]} />
        <meshStandardMaterial color="#6f7f90" transparent opacity={0.28} depthWrite={false} />
      </mesh>

      {/* 조타실 */}
      <mesh visible={overview} position={[(wh.aftX + wh.foreX) / 2, (wh.bottomY + wh.topY) / 2, 0]} renderOrder={1}>
        <boxGeometry args={[wh.foreX - wh.aftX, wh.topY - wh.bottomY, wh.halfWidth * 2]} />
        <meshStandardMaterial color="#d7e6f5" transparent opacity={0.06} depthWrite={false} />
        <Edges color="#a9c3dc" />
      </mesh>

      {/* 추진축 · 프로펠러 · 키 */}
      <Rod from={shaftStart} to={PROPELLER} radius={0.04}>
        <meshStandardMaterial color="#9aa5b1" metalness={0.6} roughness={0.35} />
      </Rod>
      <group position={PROPELLER}>
        <mesh>
          <sphereGeometry args={[0.08, 16, 12]} />
          <meshStandardMaterial color="#c9a24a" metalness={0.7} roughness={0.3} />
        </mesh>
        {[0, 1, 2].map((k) => (
          <group key={k} rotation={[(k * Math.PI * 2) / 3, 0, 0]}>
            <mesh position={[0, 0.15, 0]} rotation={[0.4, 0, 0]}>
              <boxGeometry args={[0.04, 0.26, 0.14]} />
              <meshStandardMaterial color="#c9a24a" metalness={0.7} roughness={0.3} />
            </mesh>
          </group>
        ))}
      </group>
      <mesh position={[PROPELLER[0] - 0.35, PROPELLER[1] + 0.2, 0]}>
        <boxGeometry args={[0.3, 0.7, 0.04]} />
        <meshStandardMaterial color="#7f8c99" />
      </mesh>

      {/* 흘수선(바다 수면) */}
      <mesh position={[0, WATERLINE_Y, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={0}>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#1d5a8a" transparent opacity={0.16} side={DoubleSide} depthWrite={false} />
      </mesh>

      {overview && (
        <Html position={[roomMidX, 1.2, 0]} center className="scene-tag">
          기관실
        </Html>
      )}
    </group>
  )
}
