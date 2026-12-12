import { GoogleGenAI, Type } from '@google/genai'
import { PART_IDS } from './parts'

// ▼ 모델을 바꾸려면 이 한 줄만 고치면 됩니다. (모델 목록: https://ai.google.dev/gemini-api/docs/models)
//   Vercel 환경변수 VITE_GEMINI_MODEL 에 값을 넣으면 코드 수정 없이 그 값이 우선 적용됩니다.
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite'

const apiKey = import.meta.env.VITE_GEMINI_API_KEY
export const GEMINI_MODEL = import.meta.env.VITE_GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL
const model = GEMINI_MODEL

// PoC 전용: 브라우저에 키가 노출됩니다. 본선 후 공개 전에는 서버(Edge Function)로 옮기세요.
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null
export const geminiReady = Boolean(ai)

const schema = {
  type: Type.OBJECT,
  properties: {
    part_id: { type: Type.STRING, enum: PART_IDS },
    severity: { type: Type.STRING, enum: ['low', 'medium', 'high'] },
    summary: { type: Type.STRING },
    action: { type: Type.STRING },
  },
  required: ['part_id', 'severity', 'summary', 'action'],
}

// 증상 텍스트 → 고정 JSON { part_id, severity, summary, action }
export async function analyzeSymptom(text) {
  if (!ai) throw new Error('VITE_GEMINI_API_KEY 가 설정되지 않았습니다.')
  const res = await ai.models.generateContent({
    model,
    contents:
      '소형 선박 기관실 엔진 증상입니다. 가장 의심되는 부품 하나를 고르고 한국어로 짧게 답하세요.\n증상: ' +
      text,
    config: { responseMimeType: 'application/json', responseSchema: schema },
  })
  return JSON.parse(res.text)
}
