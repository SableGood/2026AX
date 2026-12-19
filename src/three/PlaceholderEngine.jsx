// Blender .glb 가 준비되기 전까지 쓰는 코드 생성 엔진룸.
// 부품 모양 = partShapes.js (실물 형태에 가깝게, 텍스처 없음). 부품 하나 = 메쉬 하나.
// 메쉬 name 을 실제 .glb 와 똑같이 맞춰서, 나중에 파일만 바꾸면 같은 로직이 그대로 동작합니다.
// 좌표는 엔진 기준 상대값 (+x 선수, -x 선미, +z 우현, -z 좌현, y=0 기관실 바닥판).
// 같은 이름의 메쉬가 여러 개면(분사노즐 3개, 배터리 2개) 함께 점멸합니다.
import { useMemo } from 'react'
import { DoubleSide } from 'three'
import { ENGINE_ORIGIN, GEAR_OUTPUT_LOCAL, PROPELLER, toEngine } from './shipLayout'
import { Edges } from '@react-three/drei'
import { Hose, Rod } from './primitives'
import { EXHAUST_ELBOW_AT, PART_ROT, SHAPES, beltDeco } from './partShapes'

const X_AXIS = PART_ROT.part_water_pump // 로컬 Y축을 선박 길이 방향으로 눕힘 (로컬 +Y = 선미, +X = 위)
const Z_AXIS = PART_ROT.part_turbocharger // 로컬 Y축을 폭 방향으로 눕힘 (로컬 +Y = 우현)
const BELT_X = 0.77 // 벨트 · 풀리 평면 (엔진 앞면 바로 앞)

// 추진축 위에서 선미관 그랜드 위치 (선박 좌표 x = -4.55 지점)
const prop = toEngine(PROPELLER)
const glandAt = (x) => {
  const [x0, y0] = GEAR_OUTPUT_LOCAL
  const t = (x - x0) / (prop[0] - x0)
  return [x, y0 + (prop[1] - y0) * t, 0]
}
const GLAND_X = -4.55 - ENGINE_ORIGIN[0]

// vertexColors: 부품 안에서 피팅 · 볼트 등 명암 구분 (partShapes 의 shade)
function Mat({ color, metal = 0.3 }) {
  return <meshStandardMaterial color={color} metalness={metal} roughness={0.5} vertexColors side={DoubleSide} />
}

// custom: AI 생성 형태 (partShapes.fitToPart 로 설치 자세 · 자리 맞춤 완료) → 회전 없이 같은 위치
function Part({ id, color, metal, custom, rotation, ...props }) {
  const geo = custom?.[id]
  return (
    <mesh name={id} geometry={geo ?? SHAPES[id]} rotation={geo ? undefined : rotation} {...props}>
      <Mat color={color} metal={metal} />
    </mesh>
  )
}

export default function PlaceholderEngine({ light, custom }) {
  const deco = useMemo(() => beltDeco(), [])
  return (
    <group>
      {/* ── 장식(부품 아님) : 엔진 베드, 벨트 풀리 · 발전기 본체, 플라이휠 하우징 ── */}
      {[-0.28, 0.28].map((z) => (
        <mesh key={z} position={[0, 0.05, z]}>
          <boxGeometry args={[1.9, 0.1, 0.1]} />
          <Mat color="#4a525c" />
        </mesh>
      ))}
      <mesh position={[BELT_X, 0, 0]} geometry={deco}>
        <Mat color="#b9c0c8" metal={0.6} />
      </mesh>
      <mesh position={[-0.74, 0.42, 0]} rotation={X_AXIS}>
        <cylinderGeometry args={[0.3, 0.3, 0.1, 28]} />
        <Mat color="#59626d" />
      </mesh>

      {/* ── 엔진 본체 (반투명) ── */}
      <mesh name="engine_body" position={[0, 0.48, 0]} geometry={SHAPES.engine_body}>
        <meshStandardMaterial color="#8a9bb0" vertexColors />
        {/* 반투명 본체 윤곽선 (밝은 배경에서 특히 필요) */}
        <Edges threshold={20} color={light ? '#111c28' : '#c9d6e4'} lineWidth={light ? 2 : 1} />
      </mesh>

      {/* ── 냉각 계통 ── */}
      <Part custom={custom} id="part_sea_strainer" color="#3fb6c9" position={[1.15, 0.14, 0.42]} />
      <Part custom={custom} id="part_water_pump" color="#4f8fd9" position={[0.84, 0.28, -0.24]} rotation={X_AXIS} />
      <Hose points={[[1.15, 0.27, 0.42], [1.12, 0.4, 0.15], [1.0, 0.3, -0.2], [0.93, 0.28, -0.24]]} />
      <Part custom={custom} id="part_heat_exchanger" color="#d9733f" position={[0.1, 0.94, 0.22]} rotation={X_AXIS} />
      <Hose points={[[0.84, 0.42, -0.19], [0.82, 0.78, -0.02], [0.7, 0.94, 0.18], [0.66, 0.94, 0.22]]} />

      {/* ── 연료 계통 (3기통 → 분사노즐 3개, 헤드 좌현 쪽) ── */}
      <Part custom={custom} id="part_fuel_filter" color="#e0b23a" position={[0.3, 0.36, -0.46]} />
      {[-0.4, 0, 0.4].map((x) => (
        <Part custom={custom} key={x} id="part_fuel_injector" color="#e8d36a" metal={0.6} position={[x, 0.86, -0.24]} rotation={PART_ROT.part_fuel_injector} />
      ))}

      {/* ── 윤활 ── */}
      <Part custom={custom} id="part_oil_filter" color="#c75a8a" position={[0.25, 0.26, 0.45]} />

      {/* ── 전기·시동 ── */}
      <Part custom={custom} id="part_alternator_belt" color="#2a2a2a" position={[BELT_X, 0, 0]} />
      <Part custom={custom} id="part_starter_motor" color="#7a8fa3" position={[-0.55, 0.22, 0.46]} rotation={X_AXIS} />
      {[-0.52, -0.26].map((z) => (
        <Part custom={custom} key={z} id="part_battery" color="#3a3f47" position={[1.45, 0.11, z]} />
      ))}

      {/* ── 배기·흡기 ── */}
      <Part custom={custom} id="part_turbocharger" color="#a3a9b0" metal={0.7} position={[-0.42, 0.74, -0.5]} rotation={Z_AXIS} />
      <Part custom={custom} id="part_exhaust_elbow" color="#b0563a" position={EXHAUST_ELBOW_AT} />
      <Hose points={[[-0.63, 1.04, -0.38], [-0.8, 1.02, -0.37], [-1.4, 0.75, -0.35], [-2.2, 0.85, -0.55]]} radius={0.06} />

      {/* ── 동력전달 ── */}
      <Part custom={custom} id="part_gearbox" color="#5e7d5a" position={[-0.98, 0.36, 0]} />
      <Rod name="part_stern_gland" from={glandAt(GLAND_X + 0.1)} to={glandAt(GLAND_X - 0.1)} geometry={custom?.part_stern_gland ?? SHAPES.part_stern_gland}>
        <Mat color="#8f6bd1" />
      </Rod>

      {/* ── 배수 (위치는 슬롯으로 이동) ── */}
      <Part custom={custom} id="part_bilge_pump" color="#56b37a" />
    </group>
  )
}
