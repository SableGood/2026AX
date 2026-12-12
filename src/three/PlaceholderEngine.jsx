// Blender .glb 가 준비되기 전까지 쓰는 더미 엔진룸 (원기둥/박스로만 구성).
// 메쉬 name 을 실제 .glb 와 똑같이 맞춰서, 나중에 파일만 바꾸면 같은 로직이 그대로 동작합니다.
// 좌표는 엔진 기준 상대값 (+x 선수, -x 선미, +z 우현, -z 좌현, y=0 기관실 바닥판).
// 같은 이름의 메쉬가 여러 개면(분사노즐 4개, 배터리 2개) 함께 점멸합니다.
import { ENGINE_ORIGIN, GEAR_OUTPUT_LOCAL, PROPELLER, toEngine } from './shipLayout'
import { Edges } from '@react-three/drei'
import { Hose, Rod } from './primitives'

const X_AXIS = [0, 0, Math.PI / 2] // 원기둥을 선박 길이 방향으로 눕힘
const Z_AXIS = [Math.PI / 2, 0, 0] // 원기둥을 폭 방향으로 눕힘

// 추진축 위에서 선미관 그랜드 위치 (선박 좌표 x = -4.55 지점)
const prop = toEngine(PROPELLER)
const glandAt = (x) => {
  const [x0, y0] = GEAR_OUTPUT_LOCAL
  const t = (x - x0) / (prop[0] - x0)
  return [x, y0 + (prop[1] - y0) * t, 0]
}
const GLAND_X = -4.55 - ENGINE_ORIGIN[0]

function Mat({ color, metal = 0.3 }) {
  return <meshStandardMaterial color={color} metalness={metal} roughness={0.5} />
}

export default function PlaceholderEngine({ light }) {
  return (
    <group>
      {/* ── 장식(부품 아님) : 엔진 베드, 발전기 본체, 플라이휠 하우징 ── */}
      {[-0.28, 0.28].map((z) => (
        <mesh key={z} position={[0, 0.05, z]}>
          <boxGeometry args={[1.9, 0.1, 0.1]} />
          <Mat color="#4a525c" />
        </mesh>
      ))}
      <mesh position={[0.66, 0.78, 0.3]} rotation={X_AXIS}>
        <cylinderGeometry args={[0.1, 0.1, 0.18, 20]} />
        <Mat color="#b9c0c8" metal={0.6} />
      </mesh>
      <mesh position={[-0.74, 0.42, 0]} rotation={X_AXIS}>
        <cylinderGeometry args={[0.3, 0.3, 0.1, 28]} />
        <Mat color="#59626d" />
      </mesh>

      {/* ── 엔진 본체 (반투명) ── */}
      <mesh name="engine_body" position={[0, 0.48, 0]}>
        <boxGeometry args={[1.4, 0.7, 0.7]} />
        <meshStandardMaterial color="#8a9bb0" />
        {/* 반투명 본체 윤곽선 (밝은 배경에서 특히 필요) */}
        <Edges color={light ? '#111c28' : '#c9d6e4'} lineWidth={light ? 2 : 1} />
      </mesh>

      {/* ── 냉각 계통 ── */}
      <mesh name="part_sea_strainer" position={[1.15, 0.14, 0.42]}>
        <cylinderGeometry args={[0.09, 0.09, 0.26, 20]} />
        <Mat color="#3fb6c9" />
      </mesh>
      <mesh name="part_water_pump" position={[0.8, 0.3, -0.18]} rotation={X_AXIS}>
        <cylinderGeometry args={[0.12, 0.12, 0.14, 24]} />
        <Mat color="#4f8fd9" />
      </mesh>
      <Hose points={[[1.15, 0.28, 0.42], [1.1, 0.4, 0.2], [0.95, 0.32, -0.05], [0.87, 0.3, -0.18]]} />
      <mesh name="part_heat_exchanger" position={[0.1, 0.94, 0.22]} rotation={X_AXIS}>
        <cylinderGeometry args={[0.11, 0.11, 0.95, 24]} />
        <Mat color="#d9733f" />
      </mesh>
      <Hose points={[[0.8, 0.42, -0.18], [0.8, 0.8, -0.05], [0.6, 0.94, 0.15]]} />

      {/* ── 연료 계통 ── */}
      <mesh name="part_fuel_filter" position={[0.3, 0.36, -0.46]}>
        <cylinderGeometry args={[0.07, 0.07, 0.24, 20]} />
        <Mat color="#e0b23a" />
      </mesh>
      {[-0.45, -0.15, 0.15, 0.45].map((x) => (
        <mesh key={x} name="part_fuel_injector" position={[x, 0.9, -0.1]}>
          <cylinderGeometry args={[0.03, 0.03, 0.18, 12]} />
          <Mat color="#e8d36a" metal={0.6} />
        </mesh>
      ))}

      {/* ── 윤활 ── */}
      <mesh name="part_oil_filter" position={[0.25, 0.26, 0.45]}>
        <cylinderGeometry args={[0.08, 0.08, 0.2, 20]} />
        <Mat color="#c75a8a" />
      </mesh>

      {/* ── 전기·시동 ── */}
      <mesh name="part_alternator_belt" position={[0.73, 0.6, 0.1]} rotation={[0, Math.PI / 2, 0]} scale={[1.25, 1, 1]}>
        <torusGeometry args={[0.24, 0.022, 8, 40]} />
        <Mat color="#2a2a2a" />
      </mesh>
      <mesh name="part_starter_motor" position={[-0.55, 0.22, 0.46]} rotation={X_AXIS}>
        <cylinderGeometry args={[0.09, 0.09, 0.3, 20]} />
        <Mat color="#7a8fa3" />
      </mesh>
      {[-0.52, -0.26].map((z) => (
        <mesh key={z} name="part_battery" position={[1.45, 0.11, z]}>
          <boxGeometry args={[0.3, 0.22, 0.2]} />
          <Mat color="#3a3f47" />
        </mesh>
      ))}

      {/* ── 배기·흡기 ── */}
      <mesh name="part_turbocharger" position={[-0.42, 0.74, -0.5]} rotation={Z_AXIS}>
        <cylinderGeometry args={[0.14, 0.14, 0.18, 24]} />
        <Mat color="#a3a9b0" metal={0.7} />
      </mesh>
      <mesh name="part_exhaust_elbow" position={[-0.42, 0.88, -0.38]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.16, 0.065, 12, 24, Math.PI / 2]} />
        <Mat color="#b0563a" />
      </mesh>
      <Hose points={[[-0.42, 1.04, -0.38], [-0.65, 1.02, -0.36], [-1.4, 0.75, -0.35], [-2.2, 0.85, -0.55]]} radius={0.06} />

      {/* ── 동력전달 ── */}
      <mesh name="part_gearbox" position={[-0.98, 0.36, 0]}>
        <boxGeometry args={[0.42, 0.46, 0.5]} />
        <Mat color="#5e7d5a" />
      </mesh>
      <Rod name="part_stern_gland" from={glandAt(GLAND_X + 0.1)} to={glandAt(GLAND_X - 0.1)} radius={0.075}>
        <Mat color="#8f6bd1" />
      </Rod>

      {/* ── 배수 (위치는 슬롯으로 이동) ── */}
      <mesh name="part_bilge_pump">
        <boxGeometry args={[0.2, 0.16, 0.2]} />
        <Mat color="#56b37a" />
      </mesh>
    </group>
  )
}
