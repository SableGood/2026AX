import { GoogleGenAI } from '@google/genai'
import { buildPrompt, normalizeResult, schemaFor } from './prompt.js'

// ▼ 모델을 바꾸려면 이 한 줄만 고치면 됩니다. (모델 목록: https://ai.google.dev/gemini-api/docs/models)
//   Vercel 환경변수 VITE_GEMINI_MODEL 에 값을 넣으면 코드 수정 없이 그 값이 우선 적용됩니다.
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite'

const apiKey = import.meta.env.VITE_GEMINI_API_KEY
export const GEMINI_MODEL = import.meta.env.VITE_GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL
const model = GEMINI_MODEL

// PoC 전용: 브라우저에 키가 노출됩니다. 본선 후 공개 전에는 서버(Edge Function)로 옮기세요.
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null
export const geminiReady = Boolean(ai)

// 스키마 · 프롬프트 · 응답 정리 = prompt.js (평가 스크립트와 같은 코드)
export { sailOf, normalizeResult } from './prompt.js'

// 증상 텍스트(+ 사진) → 고정 JSON
// { part_id, severity, sail, confidence, summary, visual_finding, emergency_steps[3], action, required_parts[] }
// 안전 규칙(safety.js)은 호출하는 쪽(useDiagnosis)에서 적용 · 오프라인·샘플 결과에도 같은 규칙
// image: compressImage() 결과 { mimeType, base64 } (없으면 텍스트만 보냄)
// lang: 선원 언어 코드 (ko · en · vi · id). ko 외: 기본 필드는 한국어, crew 에 선원 언어 번역
export async function analyzeSymptom(text, image = null, lang = 'ko') {
  if (!ai) throw new Error('VITE_GEMINI_API_KEY 가 설정되지 않았습니다.')
  const prompt = buildPrompt(text, { hasImage: Boolean(image), lang })
  const parts = [{ text: prompt }]
  if (image) parts.unshift({ inlineData: { mimeType: image.mimeType, data: image.base64 } })
  const res = await ai.models.generateContent({
    model,
    contents: [{ role: 'user', parts }],
    config: { responseMimeType: 'application/json', responseSchema: schemaFor(lang) },
  })
  return normalizeResult(JSON.parse(res.text), lang)
}
