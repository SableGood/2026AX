// 부품 정보 → Gemini → 3D 형태 JSON (진단과 같은 키 · 모델)
import { GoogleGenAI } from '@google/genai'
import { GEMINI_MODEL } from './gemini'
import { MIN_PRIMS, SHAPE_SCHEMA, buildShapePrompt, sanitizeShape } from './shapePrompt'
import { refSize } from '../three/partShapes'

const apiKey = import.meta.env.VITE_GEMINI_API_KEY
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null
export const shapeAIReady = Boolean(ai)

export async function generateShape({ id, label, info }) {
  if (!ai) throw new Error('VITE_GEMINI_API_KEY 가 설정되지 않음')
  const t0 = performance.now()
  // 응답이 깨지거나(숫자 폭주 등) 20초 넘으면 실패 처리 → 한 번 재시도, 그래도 실패면 기본 형태 유지
  const once = async () => {
    const call = ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [{ role: 'user', parts: [{ text: buildShapePrompt({ id, label, info, refSize: refSize(id) }) }] }],
      config: { responseMimeType: 'application/json', responseSchema: SHAPE_SCHEMA, temperature: 0.4, maxOutputTokens: 4096 },
    })
    const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('Gemini 응답 20초 초과')), 20000))
    const res = await Promise.race([call, timeout])
    return sanitizeShape(JSON.parse(res.text))
  }
  const ask = () => once().catch(() => once())
  let shape = await ask()
  // 조각이 너무 적으면(밋밋한 형태) 한 번 더 요청해서 더 자세한 쪽 사용
  if (shape.primitives.length < MIN_PRIMS) {
    const again = await ask().catch(() => null)
    if (again && again.primitives.length > shape.primitives.length) shape = again
  }
  return { ...shape, info, model: GEMINI_MODEL, ms: Math.round(performance.now() - t0) }
}
