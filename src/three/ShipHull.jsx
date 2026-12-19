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

// 흘수선 높이에서 선체 폭 (단면을 이분법으로 풀어서 선체 표면 위의 점)
function waterlinePoint(x, side) {
  if (keelY(x) >= WATERLINE_Y) return null
  let lo = 0
  let hi = 1
  for (let k = 0; k < 24; k++) {
    const m = (lo + hi) / 2
    if (hullPoint(x, m)[1] < WATERLINE_Y) lo = m
    else hi = m
  }
  const p = hullPoint(x, side * hi)
  return [p[0], WATERLINE_Y, p[2]]
}

// overview: 선박 전체 보기일 때만 조타실·'기관실' 라벨 표시 (기관실 보기에서는 시야를 가려서 숨김)
// 밝은 배경용 / 어두운 배경용 색. 늑골선 · 바다 평면은 화면을 어지럽혀서 제거, 외곽선 + 흘수선만
const PALETTE = {
  dark: { fill: '#7fb3d9', fillOp: 0.08, sheer: '#a9cbe6', keel: '#5f7d99', water: '#43C6DB', lw: 1.4, bulk: 0.05, floor: '#6f7f90', wh: '#7f9cb8' },
  light: { fill: '#8fb4d4', fillOp: 0.12, sheer: '#3d6488', keel: '#7d9ab5', water: '#2aa7bd', lw: 1.6, bulk: 0.06, floor: '#5b6b7b', wh: '#7d9ab5' },
}

export default function ShipHull({ overview, light }) {
  const c = light ? PALETTE.light : PALETTE.dark
  const hull = useMemo(() => buildHull(), [])
  const transom = useMemo(() => buildSection(STERN_X), [])
  const aftBulkhead = useMemo(() => buildSection(ENGINE_ROOM.aftX, 0.95), [])
  const foreBulkhead = useMemo(() => buildSection(ENGINE_ROOM.foreX, 0.95), [])
  const lines = useMemo(() => {
    const sheerPort = linePoints((x) => hullPoint(x, -1))
    const sheerStbd = linePoints((x) => hullPoint(x, 1))
    const keel = linePoints((x) => hullPoint(x, 0))
    const water = [1, -1].map((side) => linePoints((x) => waterlinePoint(x, side), 80).filter(Boolean))
    const transomLine = Array.from({ length: NT + 1 }, (_, j) => hullPoint(STERN_X, tAt(j)))
    transomLine.push(transomLine[0])
    return { sheerPort, sheerStbd, keel, water, transomLine }
  }, [])

  const roomLen = ENGINE_ROOM.foreX - ENGINE_ROOM.aftX
  const roomMidX = (ENGINE_ROOM.foreX + ENGINE_ROOM.aftX) / 2
  const wh = WHEELHOUSE
  const shaftStart = toShip(GEAR_OUTPUT_LOCAL)

  return (
    <group>
      {/* 선체 외판 */}
      <mesh geometry={hull} renderOrder={1}>
        <meshStandardMaterial color={c.fill} transparent opacity={c.fillOp} side={DoubleSide} depthWrite={false} />
      </mesh>
      <mesh geometry={transom} renderOrder={1}>
        <meshStandardMaterial color={c.fill} transparent opacity={c.fillOp} side={DoubleSide} depthWrite={false} />
      </mesh>
      <Line points={lines.sheerPort} color={c.sheer} lineWidth={c.lw} />
      <Line points={lines.sheerStbd} color={c.sheer} lineWidth={c.lw} />
      <Line points={lines.keel} color={c.keel} lineWidth={c.lw * 0.6} transparent opacity={0.6} />
      <Line points={lines.transomLine} color={c.sheer} lineWidth={c.lw * 0.75} />
      {lines.water.map((w, i) => (
        <Line key={i} points={w} color={c.water} lineWidth={c.lw * 0.8} transparent opacity={0.7} />
      ))}

      {/* 기관실 앞뒤 격벽 (아주 옅게) */}
      <mesh geometry={aftBulkhead} renderOrder={2}>
        <meshStandardMaterial color="#5aa9e6" transparent opacity={c.bulk} side={DoubleSide} depthWrite={false} />
      </mesh>
      <mesh geometry={foreBulkhead} renderOrder={2}>
        <meshStandardMaterial color="#5aa9e6" transparent opacity={c.bulk} side={DoubleSide} depthWrite={false} />
      </mesh>

      {/* 기관실 바닥판(그레이팅) */}
      <mesh position={[roomMidX + 0.2, ENGINE_ORIGIN[1] - 0.01, 0]} renderOrder={2}>
        <boxGeometry args={[roomLen - 0.6, 0.02, 1.5]} />
        <meshStandardMaterial color={c.floor} transparent opacity={0.18} depthWrite={false} />
      </mesh>

      {/* 조타실 */}
      <mesh visible={overview} position={[(wh.aftX + wh.foreX) / 2, (wh.bottomY + wh.topY) / 2, 0]} renderOrder={1}>
        <boxGeometry args={[wh.foreX - wh.aftX, wh.topY - wh.bottomY, wh.halfWidth * 2]} />
        <meshStandardMaterial color="#d7e6f5" transparent opacity={0.06} depthWrite={false} />
        <Edges color={c.wh} transparent opacity={0.7} />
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

      {overview && (
        <Html position={[roomMidX, 1.2, 0]} center className="scene-tag">
          기관실
        </Html>
      )}
    </group>
  )
}
