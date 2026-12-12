// 선박 좌표계 (단위: 미터, 약 12m급 연안 어선 기준의 단순화 모델)
//  +x = 선수(앞) / -x = 선미(뒤),  +y = 위,  +z = 우현 / -z = 좌현
//  y = 0 근처가 흘수선(물 높이)입니다.

export const STERN_X = -6.0 // 선미(트랜섬) 위치
export const BOW_X = 6.2 // 선수 끝
export const MAX_HALF_BEAM = 1.8 // 최대 반폭 (전폭 3.6m)
export const WATERLINE_Y = 0.25

// 기관실: 조타실 아래, 선체 중앙보다 약간 뒤쪽 (소형 어선의 일반적인 배치)
export const ENGINE_ROOM = { aftX: -4.8, foreX: -0.6 }
// 엔진 기준점 = 기관실 바닥판(엔진 베드) 높이의 엔진 중심. 부품 좌표는 이 점 기준 상대값입니다.
export const ENGINE_ORIGIN = [-2.0, -0.5, 0]
// 조타실 (기관실 바로 위)
export const WHEELHOUSE = { aftX: -3.4, foreX: -0.8, bottomY: 1.0, topY: 2.3, halfWidth: 1.15 }

// 추진축: 감속기 출력축(엔진 기준 상대) → 선미 아래 프로펠러(선박 좌표)
export const GEAR_OUTPUT_LOCAL = [-1.18, 0.25, 0]
export const PROPELLER = [-5.45, -0.98, 0]

const clamp01 = (v) => Math.min(1, Math.max(0, v))

export function halfBeam(x) {
  if (x < 0) return MAX_HALF_BEAM - 0.3 * (x / STERN_X) ** 2
  const r = x / BOW_X
  return MAX_HALF_BEAM * Math.max(0, 1 - r * r) ** 0.55
}

export function sheerY(x) {
  return 1.0 + 0.5 * Math.max(0, x / BOW_X) ** 2
}

export function keelY(x) {
  if (x < -2) return -1.0 + 0.4 * clamp01((-x - 2) / 4)
  if (x <= 2) return -1.0
  return -1.0 + 2.4 * ((x - 2) / (BOW_X - 2)) ** 2
}

// 단면 모양: 지수가 클수록 U형(둥근 바닥), 작을수록 V형(선수 쪽)
function sectionPower(x) {
  return x > 2 ? 1.8 - 0.8 * clamp01((x - 2) / (BOW_X - 2)) : 1.8
}

// t: -1(좌현 뱃전) ~ 0(용골) ~ 1(우현 뱃전)
export function hullPoint(x, t) {
  const k = keelY(x)
  const s = sheerY(x)
  return [x, k + (s - k) * Math.abs(t) ** sectionPower(x), halfBeam(x) * t]
}

// 엔진 기준 상대 좌표 → 선박 좌표
export const toShip = ([x, y, z]) => [x + ENGINE_ORIGIN[0], y + ENGINE_ORIGIN[1], z + ENGINE_ORIGIN[2]]
// 선박 좌표 → 엔진 기준 상대 좌표
export const toEngine = ([x, y, z]) => [x - ENGINE_ORIGIN[0], y - ENGINE_ORIGIN[1], z - ENGINE_ORIGIN[2]]
