// 부품 정보 → Gemini → 3D 형태(프리미티브 JSON) 스키마 · 프롬프트 · 검증
// 브라우저 전용 코드 없음 (node 에서도 import 가능)
import { Type } from '@google/genai'

export const PRIM_TYPES = ['cylinder', 'cone', 'box', 'torus', 'sphere', 'hex']
export const MAX_PRIMS = 40

export const SHAPE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING, description: '형태 요약 (한국어 한 줄, 개조식)' },
    real_size_mm: { type: Type.ARRAY, items: { type: Type.INTEGER }, description: '설치 상태 전체 크기 [X, Y, Z] mm' },
    primitives: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          label: { type: Type.STRING, description: '조각 이름 (예: 캔, 마운트 헤드, 볼트)' },
          type: { type: Type.STRING, enum: PRIM_TYPES },
          size: { type: Type.ARRAY, items: { type: Type.INTEGER }, description: '치수 mm (타입별 의미는 지침 참고)' },
          pos: { type: Type.ARRAY, items: { type: Type.INTEGER }, description: '중심 위치 [x, y, z] mm' },
          rot: { type: Type.ARRAY, items: { type: Type.INTEGER }, description: '회전 [x, y, z] 도(degree)' },
          shade: { type: Type.INTEGER, description: '명암 3(어두운 피팅·고무) ~ 10(본체)' },
        },
        required: ['type', 'size', 'pos'],
      },
    },
  },
  required: ['summary', 'primitives'],
}

// 부품별 형태 특징 (실물 사진 · 매뉴얼 기준) → 프롬프트에 같이 넣어 형태 정확도 보강
export const FEATURES = {
  engine_body: '오일팬 · 실린더 블록 · 헤드 · 밸브 커버 · 주유구가 위로 쌓인 직렬 3기통',
  part_sea_strainer: '아래 받침 · 투명 원통 보울 · 위 뚜껑 · T자 손잡이 · 좌우 호스 입출구',
  part_water_pump: '임펠러 하우징(납작한 원통) · 볼트 6개 커버 · 중앙 흡입구 · 접선 방향 토출구 · 뒤쪽 베어링 하우징',
  part_heat_exchanger: '수평 원통 셸 · 냉각 핀/띠 여러 줄 · 양 끝 돔형 엔드캡 · 위쪽 주입구 캡 · 아래 받침 2개',
  part_fuel_filter: '위 마운트 헤드(좌우 연료 입출구) · 캔 · 그립 리브 · 아래 유수분리 보울 · 드레인 꼭지',
  part_fuel_injector: '위 육각 너트 · 옆 연료 입구관 · 가는 원통 본체 · 고정 클램프 · 아래 노즐 팁',
  part_oil_filter: '스핀온 원통 캔 · 위 마운트 플레이트 · 바닥 쪽 세로 그립 홈 여러 개 · 라벨 띠',
  part_alternator_belt: '크랭크 · 펌프 · 발전기 풀리 3개를 감는 V벨트 고리 (엔진 앞면, YZ 평면)',
  part_starter_motor: '원통 모터 · 위에 나란한 작은 솔레노이드 · 마운트 플랜지 · 피니언 노즈 · 단자',
  part_battery: '직육면체 케이스 · 뚜껑 · 단자 2개 · 셀 캡 6개',
  part_turbocharger: '달팽이형 터빈 · 컴프레서 하우징 2개 · 중앙 하우징 · 흡입구 · 토출구',
  part_exhaust_elbow: '아래 플랜지 · 위로 올라와 90도 꺾이는 굵은 관 · 냉각수 주입구 · 끝 호스 밴드',
  part_gearbox: '플라이휠 쪽 벨 하우징 · 직육면체 기어 케이스 · 위 커버 · 변속 레버 · 출력 플랜지',
  part_stern_gland: '축을 감싸는 고무 호스 + 클램프 2개 · 패킹 박스 · 플랜지 · 육각 그랜드 너트',
  part_bilge_pump: '슬릿 있는 흡입 받침 · 원통 몸통 · 돔 뚜껑 · 옆 토출구 · 전선',
}
export const MIN_PRIMS = 8

// 부품별 좌표 기준 (메쉬 회전 없이 설치 상태 그대로)
const FRAME = {
  default: 'X = 선수 방향(엔진 길이 방향), Y = 위, Z = 우현 쪽. 실제 설치된 자세 그대로',
  part_stern_gland: 'Y = 추진축 방향 (축이 Y축을 따라 관통, +Y = 선미 쪽), X·Z = 축 단면',
}

export function buildShapePrompt({ id, label, info, refSize }) {
  const frame = FRAME[id] ?? FRAME.default
  const ref = refSize ? refSize.map((v) => Math.round(v * 500)).join(' × ') : null
  return `너는 선박 엔진룸 부품 3D 모델러다. 아래 부품 정보를 보고, 텍스처 없이 실물 형태가 드러나는 3D 형태를
기본 도형(프리미티브) 조합으로 만들어 JSON 으로만 답하라.

[부품] ${label} (${id})
[부품 정보] ${info || '(추가 정보 없음)'}
[형태 특징] ${FEATURES[id] ?? '-'}
[엔진] YANMAR 3YM30AE 계열 소형 선박 디젤 엔진
[좌표계] 단위 mm, 부품 중심 근처를 원점으로. ${frame}
${ref ? `[참고 크기] 앱 배치 공간 약 ${ref} mm (X × Y × Z). 비율 참고용, 실제 치수 우선` : ''}

[도형 규칙] size 의미
- cylinder: [지름, 길이] · 기본 축 = Y
- cone: [아래 지름, 길이, 위 지름] · 기본 축 = Y
- box: [X 폭, Y 높이, Z 깊이]
- torus: [링 중심선 지름, 관 지름] · 기본 = XY 평면의 링(축 = Z). 수평 링은 rot [90,0,0]
- sphere: [지름]
- hex: [대각 지름, 높이] · 육각 너트 · 축 = Y
- rot: 도(degree), X→Y→Z 순서
- 모든 숫자는 정수 (mm · 도)
- shade: 본체 10, 금속 피팅 7, 볼트·고무·어두운 부분 4

[요구]
- 반드시 12 ~ ${MAX_PRIMS - 10}개 조각. 본체 + 특징(리브, 플랜지, 볼트, 입출구, 단자, 손잡이 등)을 실물처럼
- 조각끼리 붙어 있게 (떠 있는 조각 금지)
- 실제 부품 치수 기준 (mm)`
}

const num = (v, lo, hi, d = 0) => (Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Number(v))) : d)
const vec = (a, lo, hi, d = 0) => [0, 1, 2].map((i) => num(Array.isArray(a) ? a[i] : undefined, lo, hi, d))

// Gemini 응답 정리: 타입 · 숫자 범위 검증, 잘못된 조각 버림
export function sanitizeShape(raw) {
  const list = Array.isArray(raw?.primitives) ? raw.primitives : []
  const prims = list
    .filter((p) => PRIM_TYPES.includes(p?.type) && Array.isArray(p.size) && p.size.length)
    .slice(0, MAX_PRIMS)
    .map((p) => ({
      label: String(p.label ?? '').slice(0, 30),
      type: p.type,
      size: vec(p.size, 0.5, 5000, 0).map((v, i) => (i < p.size.length ? v : 0)),
      pos: vec(p.pos, -5000, 5000),
      rot: vec(p.rot, -360, 360),
      shade: num(p.shade > 1 ? p.shade / 10 : p.shade, 0.25, 1, 1),
    }))
    .filter((p) => p.size[0] > 0)
  if (prims.length < 2) throw new Error('형태 조각이 부족함 (Gemini 응답 확인)')
  return {
    summary: String(raw.summary ?? '').slice(0, 120),
    real_size_mm: Array.isArray(raw.real_size_mm) ? vec(raw.real_size_mm, 0, 10000) : null,
    primitives: prims,
  }
}
