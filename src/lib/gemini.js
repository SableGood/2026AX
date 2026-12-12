import { GoogleGenAI, Type } from '@google/genai'
import { PARTS, PART_IDS } from './parts'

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

// 프롬프트에 부품 목록(ID·이름·계통·대표 증상)을 넣어서 parts.js 와 항상 같은 목록을 쓰게 합니다.
const PART_GUIDE = PARTS.map((p) => `- ${p.id}: ${p.label} [${p.system}] ${p.hint}`).join('\n')

// 증상 텍스트(+ 사진) → 고정 JSON { part_id, severity, summary, action }
// image: compressImage() 결과 { mimeType, base64 } (없으면 텍스트만 보냄)
export async function analyzeSymptom(text, image = null) {
  if (!ai) throw new Error('VITE_GEMINI_API_KEY 가 설정되지 않았습니다.')
  const prompt =
    '소형 선박(연안 어선) 기관실의 디젤 엔진 증상입니다. 아래 부품 목록에서 가장 의심되는 부품 하나의 ID를 고르고, ' +
    'summary(증상 요약)와 action(점검·조치)은 한국어로 짧게 답하세요.' +
    (image ? ' 첨부한 사진(기관실·부품 사진)에 보이는 누유·부식·파손·벨트 상태 등도 함께 판단하세요.' : '') +
    '\n\n부품 목록:\n' +
    PART_GUIDE +
    '\n\n증상: ' +
    (text?.trim() || '(말로 설명한 증상 없음, 사진만 보고 판단)')
  const parts = [{ text: prompt }]
  if (image) parts.unshift({ inlineData: { mimeType: image.mimeType, data: image.base64 } })
  const res = await ai.models.generateContent({
    model,
    contents: [{ role: 'user', parts }],
    config: { responseMimeType: 'application/json', responseSchema: schema },
  })
  return JSON.parse(res.text)
}
