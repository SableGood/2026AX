// 부품별 실물형 지오메트리 (텍스처 없이 형태만). 부품 하나 = 메쉬 하나(합친 지오메트리)라서
// 이름 매칭 · 하이라이트 · 점멸 · 탭 선택 로직은 그대로 동작.
// 명암: 조각마다 vertex color(회색 농도)를 넣어 금속 피팅 · 볼트 · 고무를 구분 (재질 색 × 농도).
// 기준: YANMAR 3YM30AE 부품 사진 · 비율 (plan/부품_모델링_자료_1218.pdf), 크기는 기존 더미 배치에 맞춤.
import {
  BoxGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  LatheGeometry,
  Matrix4,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

const PI = Math.PI
const LAY_X = [0, 0, -PI / 2] // 원기둥(Y축)을 +X 방향으로 눕힘
const LAY_Z = [PI / 2, 0, 0] // 원기둥(Y축)을 Z 방향으로 눕힘
const RING_Y = [PI / 2, 0, 0] // 토러스(기본 Z축)를 Y축 둘레로

// 조각 배치 + 명암(shade 0~1) 부여 → 합치기 좋은 non-indexed 지오메트리
function put(geom, { p = [0, 0, 0], r = [0, 0, 0], s = 1, sc = [1, 1, 1] } = {}) {
  geom.applyMatrix4(new Matrix4().compose(new Vector3(...p), new Quaternion().setFromEuler(new Euler(...r)), new Vector3(...sc)))
  const g = geom.index ? geom.toNonIndexed() : geom
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k)
  const n = g.attributes.position.count
  g.setAttribute('color', new Float32BufferAttribute(new Float32Array(n * 3).fill(s), 3))
  return g
}

const merge = (list) => {
  const g = mergeGeometries(list)
  g.computeBoundingSphere()
  return g
}

const cyl = (rt, rb, h, seg = 20) => new CylinderGeometry(rt, rb, h, seg)
const box = (w, h, d) => new BoxGeometry(w, h, d)
const rbox = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 2, r)
const ring = (R, t, seg = 24) => new TorusGeometry(R, t, 6, seg)
// [반지름, 높이] 목록을 Y축 둘레로 회전
const lathe = (pts, seg = 24) => new LatheGeometry(pts.map(([r, y]) => new Vector2(r, y)), seg)

// 원주를 따라 같은 조각 반복 (볼트, 리브, 슬릿)
function around(n, radius, y, make, s) {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * PI * 2
    return put(make(), { p: [Math.cos(a) * radius, y, Math.sin(a) * radius], r: [0, -a, 0], s })
  })
}

// 엔진 본체: 오일팬 + 실린더 블록 + 헤드 + 밸브 커버 + 주유구 (반투명 표시)
function engineBody() {
  return merge([
    put(rbox(1.1, 0.14, 0.46, 0.03), { p: [0.02, -0.28, 0] }),
    put(rbox(1.4, 0.4, 0.62, 0.04), { p: [0, -0.02, 0] }),
    put(rbox(1.32, 0.13, 0.56, 0.03), { p: [0, 0.245, 0] }),
    put(rbox(1.16, 0.09, 0.38, 0.04), { p: [0.02, 0.35, 0.03] }),
    put(cyl(0.035, 0.035, 0.06), { p: [0.35, 0.42, 0.1] }),
  ])
}

// 해수 스트레이너: 받침 + 투명 보울 + 뚜껑 + T 손잡이 + 입·출구
function seaStrainer() {
  return merge([
    put(lathe([[0, -0.13], [0.078, -0.13], [0.082, -0.115], [0.082, -0.07], [0.07, -0.06], [0, -0.06]]), { s: 0.6 }),
    put(cyl(0.068, 0.068, 0.13, 24), { p: [0, 0.005, 0] }),
    put(ring(0.069, 0.006), { p: [0, -0.03, 0], r: RING_Y, s: 0.6 }),
    put(ring(0.069, 0.006), { p: [0, 0.04, 0], r: RING_Y, s: 0.6 }),
    put(lathe([[0, 0.07], [0.088, 0.07], [0.09, 0.085], [0.07, 0.1], [0, 0.1]]), { s: 0.7 }),
    put(cyl(0.012, 0.012, 0.04, 10), { p: [0, 0.115, 0], s: 0.45 }),
    put(box(0.11, 0.016, 0.018), { p: [0, 0.135, 0], s: 0.45 }),
    put(cyl(0.026, 0.026, 0.07), { p: [0.1, -0.09, 0], r: LAY_X, s: 0.6 }),
    put(cyl(0.026, 0.026, 0.07), { p: [-0.1, -0.09, 0], r: LAY_X, s: 0.6 }),
  ])
}

// 해수 펌프(임펠러 펌프): 하우징 + 볼류트 + 볼트 커버 + 중앙 흡입구 + 위쪽 토출구 + 베어링 하우징
// 로컬 Y = 펌프 축(메쉬를 X축으로 눕혀 배치), 로컬 -Y = 커버(선수 쪽), 로컬 +X = 위
function waterPump() {
  return merge([
    put(cyl(0.095, 0.095, 0.08, 28)),
    put(cyl(0.075, 0.075, 0.08, 24), { p: [0.03, 0, 0.035] }),
    put(cyl(0.102, 0.102, 0.016, 28), { p: [0, -0.048, 0], s: 0.8 }),
    ...around(6, 0.086, -0.06, () => cyl(0.011, 0.011, 0.012, 6), 0.45),
    put(cyl(0.028, 0.028, 0.08), { p: [0, -0.09, 0], s: 0.7 }),
    put(cyl(0.028, 0.028, 0.09), { p: [0.1, 0, 0.05], r: LAY_X, s: 0.7 }),
    put(cyl(0.04, 0.05, 0.07), { p: [0, 0.075, 0], s: 0.6 }),
  ])
}

// 열교환기: 원통 셸 + 냉각 핀(링) + 돔형 엔드캡 + 주입구 캡 + 배관 + 받침
// 로컬 Y = 길이 방향(메쉬를 X축으로 눕힘), 로컬 +X = 위
function heatExchanger() {
  const fins = Array.from({ length: 11 }, (_, i) => put(ring(0.1, 0.01, 28), { p: [0, -0.33 + i * 0.066, 0], r: RING_Y, s: 0.85 }))
  return merge([
    put(cyl(0.095, 0.095, 0.8, 28)),
    ...fins,
    put(lathe([[0.1, 0.39], [0.112, 0.4], [0.112, 0.44], [0.095, 0.47], [0.06, 0.495], [0, 0.5]], 28), { s: 0.7 }),
    put(lathe([[0.1, -0.39], [0.112, -0.4], [0.112, -0.44], [0.095, -0.47], [0.06, -0.495], [0, -0.5]], 28), { s: 0.7 }),
    put(cyl(0.025, 0.025, 0.07), { p: [0, -0.53, 0], s: 0.6 }),
    put(cyl(0.025, 0.025, 0.07), { p: [0, 0.53, 0], s: 0.6 }),
    put(cyl(0.035, 0.035, 0.06), { p: [0.11, 0.22, 0], r: LAY_X, s: 0.7 }),
    put(cyl(0.05, 0.05, 0.022, 20), { p: [0.15, 0.22, 0], r: LAY_X, s: 0.5 }),
    put(box(0.05, 0.05, 0.14), { p: [-0.11, 0.25, 0], s: 0.55 }),
    put(box(0.05, 0.05, 0.14), { p: [-0.11, -0.25, 0], s: 0.55 }),
  ])
}

// 연료 필터(유수분리기 일체): 마운트 헤드 + 캔 + 그립 리브 + 물 고임 보울 + 드레인 꼭지
function fuelFilter() {
  return merge([
    put(rbox(0.16, 0.045, 0.1, 0.012), { p: [0, 0.098, 0], s: 0.55 }),
    put(cyl(0.015, 0.015, 0.05, 10), { p: [0.1, 0.098, 0], r: LAY_X, s: 0.5 }),
    put(cyl(0.015, 0.015, 0.05, 10), { p: [-0.1, 0.098, 0], r: LAY_X, s: 0.5 }),
    put(cyl(0.01, 0.01, 0.03, 8), { p: [0.04, 0.13, 0], s: 0.4 }),
    put(lathe([[0.04, 0.076], [0.062, 0.072], [0.066, 0.06], [0.066, -0.02], [0.06, -0.032], [0.045, -0.035]], 24)),
    ...around(14, 0.066, 0.04, () => box(0.008, 0.04, 0.01), 0.85),
    put(lathe([[0.045, -0.035], [0.056, -0.04], [0.056, -0.095], [0.045, -0.105], [0, -0.107]], 24), { s: 0.8 }),
    put(cyl(0.014, 0.014, 0.025, 8), { p: [0, -0.115, 0], s: 0.45 }),
  ])
}

// 분사노즐(인젝터): 육각 너트 + 연료 입구 + 본체 + 고정 클램프 + 노즐 팁
function fuelInjector() {
  return merge([
    put(cyl(0.024, 0.024, 0.03, 6), { p: [0, 0.07, 0], s: 0.6 }),
    put(cyl(0.008, 0.008, 0.06, 8), { p: [0.03, 0.065, 0], r: LAY_X, s: 0.6 }),
    put(cyl(0.019, 0.019, 0.1, 14), { p: [0, 0.005, 0] }),
    put(box(0.075, 0.012, 0.03), { p: [0, -0.015, 0], s: 0.55 }),
    put(cyl(0.011, 0.006, 0.05, 10), { p: [0, -0.07, 0], s: 0.8 }),
  ])
}

// 오일 필터(스핀온): 마운트 플레이트 + 캔(둥근 바닥) + 바닥 쪽 그립 플루트 + 라벨 띠
function oilFilter() {
  return merge([
    put(cyl(0.07, 0.07, 0.015, 24), { p: [0, 0.1, 0], s: 0.55 }),
    put(lathe([[0, 0.092], [0.07, 0.092], [0.076, 0.08], [0.078, 0.06], [0.078, -0.07], [0.072, -0.088], [0.05, -0.1], [0, -0.1]], 28)),
    ...around(18, 0.077, -0.055, () => box(0.009, 0.05, 0.012), 0.75),
    put(ring(0.079, 0.004, 28), { p: [0, 0.03, 0], r: RING_Y, s: 0.8 }),
  ])
}

// 발전기 구동 V벨트: 크랭크 · 냉각수 펌프 · 발전기 풀리를 감싸는 경로 (엔진 앞면 YZ 평면)
export const BELT_PULLEYS = [
  { y: 0.3, z: 0, r: 0.1 }, // 크랭크 풀리
  { y: 0.62, z: -0.05, r: 0.06 }, // 청수 펌프 풀리
  { y: 0.72, z: 0.3, r: 0.05 }, // 발전기 풀리
]

function beltPath() {
  const pts = []
  for (const c of BELT_PULLEYS) {
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * PI * 2
      pts.push([c.z + Math.cos(a) * (c.r + 0.01), c.y + Math.sin(a) * (c.r + 0.01)])
    }
  }
  // 볼록 껍질(벨트가 풀리에 감기는 모양)
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const half = (list) => {
    const h = []
    for (const p of list) {
      while (h.length >= 2 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop()
      h.push(p)
    }
    return h.slice(0, -1)
  }
  const hull = [...half(pts), ...half([...pts].reverse())]
  // 일정 간격으로 다시 샘플링 (직선 구간이 꺾이지 않게)
  const seg = hull.map((p, i) => Math.hypot(...p.map((v, k) => hull[(i + 1) % hull.length][k] - v)))
  const total = seg.reduce((a, b) => a + b, 0)
  const out = []
  const N = 120
  let i = 0
  let acc = 0
  for (let n = 0; n < N; n++) {
    const d = (n / N) * total
    while (acc + seg[i] < d) acc += seg[i++]
    const t = (d - acc) / seg[i]
    const a = hull[i]
    const b = hull[(i + 1) % hull.length]
    out.push(new Vector3(0, a[1] + (b[1] - a[1]) * t, a[0] + (b[0] - a[0]) * t))
  }
  return new CatmullRomCurve3(out, true, 'centripetal')
}

function alternatorBelt() {
  // 단면: 폭(X) 넓고 두께 얇은 V벨트
  return merge([put(new TubeGeometry(beltPath(), 160, 0.011, 6, true), { sc: [1.7, 1, 1] })])
}

// 장식(부품 아님): 벨트 풀리 3개 + 냉각 핀 달린 발전기 본체. 벨트 평면 x 기준
export function beltDeco() {
  const pulley = (r) => lathe([[r, -0.022], [r, -0.012], [r - 0.016, 0], [r, 0.012], [r, 0.022], [r * 0.3, 0.022], [r * 0.3, -0.022]], 28)
  const alt = BELT_PULLEYS[2]
  return merge([
    ...BELT_PULLEYS.map((c) => put(pulley(c.r), { p: [0, c.y, c.z], r: LAY_X, s: 0.8 })),
    put(lathe([[0.03, 0.1], [0.08, 0.1], [0.095, 0.08], [0.095, -0.06], [0.085, -0.09], [0.04, -0.1]], 24), { p: [-0.12, alt.y, alt.z], r: LAY_X }),
    ...Array.from({ length: 5 }, (_, i) => put(ring(0.096, 0.006, 24), { p: [-0.18 + i * 0.03, alt.y, alt.z], r: [0, PI / 2, 0] })),
    put(cyl(0.012, 0.012, 0.13, 8), { p: [-0.07, alt.y, alt.z], r: LAY_X, s: 0.6 }),
  ])
}

// 시동 모터: 모터 본체 + 뒤 캡 + 마운트 플랜지 + 피니언 노즈 + 솔레노이드 + 단자
// 로컬 Y = 길이 방향(X축으로 눕혀 배치, +Y = 선미 쪽 플라이휠), 로컬 +X = 위
function starterMotor() {
  return merge([
    put(cyl(0.075, 0.075, 0.19, 24), { p: [0, -0.02, 0] }),
    put(lathe([[0.075, -0.115], [0.07, -0.135], [0.05, -0.15], [0, -0.155]], 24), { s: 0.7 }),
    put(cyl(0.088, 0.088, 0.016, 24), { p: [0, 0.08, 0], s: 0.55 }),
    put(cyl(0.04, 0.05, 0.07, 18), { p: [0, 0.12, 0], s: 0.75 }),
    put(cyl(0.035, 0.035, 0.14, 16), { p: [0.1, 0.02, 0], s: 0.85 }),
    put(cyl(0.008, 0.008, 0.03, 8), { p: [0.145, -0.02, 0.012], r: LAY_X, s: 0.35 }),
    put(cyl(0.008, 0.008, 0.03, 8), { p: [0.145, -0.02, -0.012], r: LAY_X, s: 0.35 }),
  ])
}

// 배터리: 케이스 + 뚜껑 + 단자 2개 + 셀 캡 6개
function battery() {
  return merge([
    put(box(0.3, 0.19, 0.2), { p: [0, -0.015, 0] }),
    put(box(0.31, 0.03, 0.21), { p: [0, 0.095, 0], s: 0.75 }),
    put(cyl(0.014, 0.016, 0.03, 12), { p: [0.11, 0.125, 0.06], s: 0.45 }),
    put(cyl(0.014, 0.016, 0.03, 12), { p: [-0.11, 0.125, 0.06], s: 0.45 }),
    ...Array.from({ length: 6 }, (_, i) => put(cyl(0.011, 0.011, 0.01, 10), { p: [-0.09 + i * 0.036, 0.113, -0.04], s: 0.5 })),
  ])
}

// 과급기(터보): 달팽이형 터빈 · 컴프레서 하우징 + 센터 하우징 + 흡입구 + 토출구
// 로컬 Y = 회전축(Z축 방향으로 배치), 로컬 -Z = 위
function turbocharger() {
  return merge([
    put(cyl(0.045, 0.045, 0.06, 18), { s: 0.6 }),
    put(ring(0.065, 0.045, 24), { p: [0, 0.06, 0], r: RING_Y, s: 0.8 }),
    put(cyl(0.065, 0.065, 0.06, 24), { p: [0, 0.06, 0], s: 0.8 }),
    put(cyl(0.04, 0.04, 0.08, 16), { p: [0, 0.06, -0.09], r: LAY_Z, s: 0.7 }),
    put(ring(0.065, 0.048, 24), { p: [0, -0.065, 0], r: RING_Y }),
    put(cyl(0.065, 0.065, 0.06, 24), { p: [0, -0.065, 0] }),
    put(cyl(0.045, 0.04, 0.06, 20), { p: [0, -0.12, 0], s: 0.75 }),
    put(cyl(0.024, 0.024, 0.08, 12), { p: [0.1, -0.065, 0.02], r: LAY_X, s: 0.75 }),
  ])
}

// 배기 믹싱 엘보: 터보 출구에서 위로 올라와 선미 쪽으로 꺾이는 굽은 관 + 플랜지 + 냉각수 주입구 + 호스 밴드
// 엔진 좌표로 만들고 중심으로 옮김 (position 은 EXHAUST_ELBOW_AT)
export const EXHAUST_ELBOW_AT = [-0.47, 0.95, -0.42]
function exhaustElbow() {
  const pts = [[-0.42, 0.85, -0.44], [-0.42, 0.95, -0.44], [-0.45, 1.01, -0.425], [-0.52, 1.04, -0.4], [-0.63, 1.04, -0.38]]
  const local = pts.map((p) => new Vector3(...p).sub(new Vector3(...EXHAUST_ELBOW_AT)))
  const o = (p) => p.map((v, i) => v - EXHAUST_ELBOW_AT[i])
  return merge([
    put(new TubeGeometry(new CatmullRomCurve3(local), 28, 0.055, 14, false)),
    put(cyl(0.078, 0.078, 0.022, 20), { p: o([-0.42, 0.86, -0.44]), s: 0.6 }),
    put(cyl(0.017, 0.017, 0.07, 10), { p: o([-0.47, 1.08, -0.42]), s: 0.6 }),
    put(ring(0.058, 0.009, 20), { p: o([-0.6, 1.04, -0.383]), r: [0, PI / 2, 0], s: 0.55 }),
  ])
}

// 감속기(KM2P 형): 벨 하우징 + 기어 케이스 + 상부 커버 + 변속 레버 + 출력 플랜지 + 받침
// 출력축 높이 = GEAR_OUTPUT_LOCAL (감속기 중심 기준 y -0.11)
function gearbox() {
  return merge([
    put(cyl(0.2, 0.15, 0.12, 28), { p: [0.15, 0, 0], r: LAY_X, s: 0.85 }),
    put(rbox(0.26, 0.36, 0.36, 0.035), { p: [-0.02, -0.02, 0] }),
    put(rbox(0.22, 0.04, 0.3, 0.012), { p: [-0.02, 0.175, 0], s: 0.75 }),
    put(cyl(0.02, 0.02, 0.03, 10), { p: [0.02, 0.2, 0.12], s: 0.5 }),
    put(box(0.016, 0.13, 0.03), { p: [0.04, 0.27, 0.12], r: [0, 0, -0.35], s: 0.45 }),
    put(cyl(0.008, 0.008, 0.08, 8), { p: [-0.06, 0.22, -0.1], s: 0.45 }),
    put(cyl(0.085, 0.085, 0.03, 24), { p: [-0.17, -0.11, 0], r: LAY_X, s: 0.6 }),
    ...[-0.13, 0.13].map((z) => put(box(0.2, 0.04, 0.06), { p: [-0.02, -0.2, z], s: 0.55 })),
  ])
}

// 선미관 그랜드: 선미관 고무호스(+클램프 2개) + 패킹 박스 + 플랜지 + 그랜드 너트 + 축
// 로컬 Y = 축 방향 (+Y = 선미 쪽)
function sternGland() {
  return merge([
    put(cyl(0.06, 0.06, 0.09, 20), { p: [0, 0.055, 0], s: 0.45 }),
    put(ring(0.062, 0.008, 20), { p: [0, 0.035, 0], r: RING_Y, s: 0.8 }),
    put(ring(0.062, 0.008, 20), { p: [0, 0.075, 0], r: RING_Y, s: 0.8 }),
    put(cyl(0.07, 0.07, 0.05, 20), { p: [0, -0.015, 0] }),
    put(cyl(0.095, 0.095, 0.012, 24), { p: [0, -0.045, 0], s: 0.7 }),
    put(cyl(0.085, 0.085, 0.035, 6), { p: [0, -0.07, 0], s: 0.6 }),
    put(cyl(0.03, 0.03, 0.06, 14), { p: [0, -0.1, 0], s: 0.8 }),
  ])
}

// 빌지 펌프(수중형): 흡입 스트레이너 받침(슬릿) + 모터 몸통 + 돔 + 토출구 + 전선
function bilgePump() {
  return merge([
    put(cyl(0.085, 0.09, 0.05, 24), { p: [0, -0.055, 0], s: 0.7 }),
    ...around(14, 0.086, -0.055, () => box(0.012, 0.03, 0.02), 0.3),
    put(cyl(0.068, 0.07, 0.08, 24), { p: [0, 0.01, 0] }),
    put(lathe([[0.068, 0.05], [0.06, 0.068], [0.035, 0.078], [0, 0.08]], 24)),
    put(cyl(0.018, 0.018, 0.08, 12), { p: [0.09, 0.02, 0], r: LAY_X, s: 0.7 }),
    put(cyl(0.006, 0.006, 0.05, 6), { p: [0, 0.1, 0], s: 0.3 }),
  ])
}

// 부품 ID → 지오메트리 (앱 시작 시 한 번만 생성)
export const SHAPES = {
  engine_body: engineBody(),
  part_sea_strainer: seaStrainer(),
  part_water_pump: waterPump(),
  part_heat_exchanger: heatExchanger(),
  part_fuel_filter: fuelFilter(),
  part_fuel_injector: fuelInjector(),
  part_oil_filter: oilFilter(),
  part_alternator_belt: alternatorBelt(),
  part_starter_motor: starterMotor(),
  part_battery: battery(),
  part_turbocharger: turbocharger(),
  part_exhaust_elbow: exhaustElbow(),
  part_gearbox: gearbox(),
  part_stern_gland: sternGland(),
  part_bilge_pump: bilgePump(),
}

// 메쉬 회전 (PlaceholderEngine 배치와 동일). 로컬 Y축을 눕혀 놓은 부품
export const PART_ROT = {
  part_water_pump: [0, 0, PI / 2],
  part_heat_exchanger: [0, 0, PI / 2],
  part_starter_motor: [0, 0, PI / 2],
  part_turbocharger: [PI / 2, 0, 0],
  part_fuel_injector: [-0.25, 0, 0],
}

// ── AI 생성 형태 (Gemini 프리미티브 JSON → 지오메트리) ──
const D = PI / 180
function primGeom({ type, size: [a, b, c] }) {
  const m = 0.001 // mm → m
  if (type === 'cylinder') return cyl((a / 2) * m, (a / 2) * m, (b || a) * m, 20)
  if (type === 'cone') return cyl(((c || a * 0.6) / 2) * m, (a / 2) * m, (b || a) * m, 20)
  if (type === 'box') return box(a * m, (b || a) * m, (c || a) * m)
  if (type === 'torus') return ring((a / 2) * m, Math.max(0.3, (b || a * 0.15) / 2) * m, 24)
  if (type === 'sphere') return new SphereGeometry((a / 2) * m, 16, 12)
  if (type === 'hex') return cyl((a / 2) * m, (a / 2) * m, (b || a * 0.5) * m, 6)
  return null
}

export function buildFromPrims(prims) {
  const list = prims
    .map((p) => {
      const g = primGeom(p)
      return g && put(g, { p: p.pos.map((v) => v * 0.001), r: p.rot.map((v) => v * D), s: p.shade })
    })
    .filter(Boolean)
  return merge(list)
}

// 기본 부품이 차지하던 공간(설치 자세 기준 바운딩 박스)
const refBoxes = {}
export function refBox(id) {
  if (!refBoxes[id]) {
    const g = SHAPES[id].clone()
    if (PART_ROT[id]) g.applyMatrix4(new Matrix4().makeRotationFromEuler(new Euler(...PART_ROT[id])))
    g.computeBoundingBox()
    refBoxes[id] = g.boundingBox
  }
  return refBoxes[id]
}
export const refSize = (id) => refBox(id).getSize(new Vector3()).toArray()

// AI 형태를 기본 부품 자리에 맞춤: 가장 긴 변을 맞추되 각 축 1.35배 이내, 중심 일치
// → 메쉬는 회전 없이(스턴 그랜드는 축 방향 그대로) 같은 position 에 놓으면 됨
export function fitToPart(geom, id) {
  const ref = refBox(id)
  const rs = ref.getSize(new Vector3())
  geom.computeBoundingBox()
  const cs = geom.boundingBox.getSize(new Vector3())
  const k = Math.min(Math.max(rs.x, rs.y, rs.z) / Math.max(cs.x, cs.y, cs.z, 1e-6), ...['x', 'y', 'z'].map((a) => (1.35 * rs[a]) / Math.max(cs[a], 1e-6)))
  geom.scale(k, k, k)
  geom.computeBoundingBox()
  const off = ref.getCenter(new Vector3()).sub(geom.boundingBox.getCenter(new Vector3()))
  geom.translate(off.x, off.y, off.z)
  geom.computeBoundingSphere()
  return geom
}

export function shapeFromPrims(prims, id) {
  return fitToPart(buildFromPrims(prims), id)
}
