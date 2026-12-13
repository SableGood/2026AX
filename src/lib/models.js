// 3D 모델 소스 선택 (우선순위 위 → 아래)
//   1) 주소 ?model=test       더미 .glb 4개(TEST_MODELS)를 부품 자리에 끼워 넣기. 나머지 부품은 코드 더미
//   2) 주소 ?glb=/models/x.glb 해당 .glb 1개를 그대로 로드 (메쉬 이름 확인용)
//   3) ENGINE_GLB              완성 엔진 .glb 1개 (public/models/ 에 넣고 경로 입력)
//   4) 없으면                  코드로 만든 더미 엔진(PlaceholderEngine)
// 예) https://2026ax-lovat.vercel.app/?model=test#/setup

// 완성 엔진 파일: public/models/engine.glb 로 넣고 '/models/engine.glb' 로 바꾸기
export const ENGINE_GLB = null

// Blender 더미 테스트 파일 → 연결할 부품 ID
// 크기·위치는 코드 더미의 같은 부품 자리에 자동으로 맞춤 (원본 비율 유지)
export const TEST_MODELS = [
  { url: '/models/test_1.glb', id: 'engine_body' },
  { url: '/models/test_2.glb', id: 'part_water_pump' },
  { url: '/models/test_3.glb', id: 'part_fuel_filter' },
  { url: '/models/test_4.glb', id: 'part_bilge_pump' },
]

function readModelSource() {
  if (typeof location === 'undefined') return { kind: 'placeholder' }
  const q = new URLSearchParams(location.search)
  if (q.get('model') === 'test') return { kind: 'test', models: TEST_MODELS }
  const glb = q.get('glb')
  // 같은 사이트의 /models/ 아래 파일만 허용
  if (glb && /^\/models\/[\w\-./]+\.glb$/.test(glb) && !glb.includes('..')) return { kind: 'glb', url: glb }
  if (ENGINE_GLB) return { kind: 'glb', url: ENGINE_GLB }
  return { kind: 'placeholder' }
}

export const MODEL_SOURCE = readModelSource()
