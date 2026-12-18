import { GoogleGenAI, Type } from '@google/genai'
import { PARTS, PART_IDS } from './parts'
import { langByCode } from './i18n'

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
    // 운항 판단 (신호등): go 운항 지장 없음 · check 정비소 점검 필요 · stop 운항 불가·견인 필요
    sail: { type: Type.STRING, enum: ['go', 'check', 'stop'] },
    summary: { type: Type.STRING },
    action: { type: Type.STRING },
    // 사진 판독 소견 (사진 없으면 '사진 없음')
    visual_finding: { type: Type.STRING },
    // 선주가 바다 위에서 바로 할 수 있는 자가 응급조치 3단계
    emergency_steps: { type: Type.ARRAY, items: { type: Type.STRING }, minItems: '3', maxItems: '3' },
    // 정비소가 미리 챙길 부품·소모품 (예: '임펠러 1개')
    required_parts: { type: Type.ARRAY, items: { type: Type.STRING }, maxItems: '5' },
  },
  required: ['part_id', 'severity', 'sail', 'summary', 'action', 'visual_finding', 'emergency_steps', 'required_parts'],
  propertyOrdering: ['part_id', 'severity', 'sail', 'summary', 'visual_finding', 'emergency_steps', 'action', 'required_parts'],
}

// 선원 언어 결과 (한국어 외 언어 선택 시 스키마에 추가)
// crew: 선원이 읽을 번역 · symptom_ko: 선원 입력 증상의 한국어 번역 (선장·정비소용)
function schemaFor(lang) {
  if (lang === 'ko') return schema
  return {
    ...schema,
    properties: {
      ...schema.properties,
      symptom_ko: { type: Type.STRING },
      crew: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          emergency_steps: { type: Type.ARRAY, items: { type: Type.STRING }, minItems: '3', maxItems: '3' },
          action: { type: Type.STRING },
        },
        required: ['summary', 'emergency_steps', 'action'],
      },
    },
    required: [...schema.required, 'symptom_ko', 'crew'],
    propertyOrdering: [...schema.propertyOrdering, 'symptom_ko', 'crew'],
  }
}

// 운항 판단 보정 (예전 결과 · 모델 누락 시 위험도로 추정)
export const sailOf = (r) => (['go', 'check', 'stop'].includes(r?.sail) ? r.sail : r?.severity === 'low' ? 'go' : 'check')

const arr = (a, n) => (Array.isArray(a) ? a.filter(Boolean).slice(0, n) : [])

// 응답 정리: 배열 길이·빈 값 보정 (모델이 형식을 어겨도 화면이 깨지지 않게)
export function normalizeResult(r, lang = 'ko') {
  const steps = arr(r.emergency_steps, 3)
  const crew =
    lang !== 'ko' && r.crew
      ? { summary: r.crew.summary || '', emergency_steps: arr(r.crew.emergency_steps, 3), action: r.crew.action || '' }
      : null
  return {
    ...r,
    sail: sailOf(r),
    crew,
    crew_lang: crew ? lang : null,
    visual_finding: r.visual_finding || '사진 없음',
    emergency_steps: steps,
    required_parts: Array.isArray(r.required_parts) ? r.required_parts.filter(Boolean).slice(0, 5) : [],
  }
}

// 프롬프트에 부품 목록(ID·이름·계통·대표 증상)을 넣어서 parts.js 와 항상 같은 목록을 쓰게 합니다.
const PART_GUIDE = PARTS.map((p) => `- ${p.id}: ${p.label} [${p.system}] ${p.hint}`).join('\n')

// 증상 텍스트(+ 사진) → 고정 JSON
// { part_id, severity, summary, visual_finding, emergency_steps[3], action, required_parts[] }
// image: compressImage() 결과 { mimeType, base64 } (없으면 텍스트만 보냄)
// lang: 선원 언어 코드 (ko · en · vi · id). ko 외: 기본 필드는 한국어, crew 에 선원 언어 번역
export async function analyzeSymptom(text, image = null, lang = 'ko') {
  if (!ai) throw new Error('VITE_GEMINI_API_KEY 가 설정되지 않았습니다.')
  const L = langByCode(lang)
  const crewGuide =
    lang === 'ko'
      ? ''
      : `\n증상은 외국인 선원이 ${L.name}(${L.label}) 또는 한국어로 입력. 위 필드는 모두 한국어(선장·정비소용).\n` +
        `- symptom_ko: 입력 증상을 한국어로 자연스럽게 번역 1~2문장\n` +
        `- crew: summary · emergency_steps(3단계, 같은 순서) · action 을 ${L.name}(${L.label})로 번역. 쉬운 말, 짧게\n`
  const prompt =
    '소형 선박(연안 어선) 기관실의 디젤 엔진 증상입니다. 아래 부품 목록에서 가장 의심되는 부품 하나의 ID를 고르세요.\n' +
    '모든 문장은 한국어, 전문용어 대신 고령 선주도 알아듣는 쉬운 말, 짧은 개조식으로 쓰세요.\n' +
    '- sail: 운항 판단. go = 운항 지장 없음(다음 입항 때 점검), check = 저속 귀항 가능하나 정비소 점검 필요, ' +
    'stop = 운항 불가·견인 필요(시동 불가, 침수, 추진 불가, 화재 위험 등)\n' +
    '- summary: 증상 요약 1문장\n' +
    '- visual_finding: 사진에서 보이는 누유·부식·파손·벨트 상태 등 판독 소견 1~2문장' +
    (image ? '' : ' (사진이 없으므로 정확히 "사진 없음")') +
    '\n' +
    '- emergency_steps: 선주가 바다 위에서 공구 없이 바로 할 수 있는 안전한 자가 응급조치 정확히 3단계, 순서대로. ' +
    '위험하면 첫 단계를 "엔진 정지" 또는 "해경 122 신고"로\n' +
    '- action: 정비소가 할 점검·수리 내용 1문장\n' +
    '- required_parts: 정비소가 미리 챙길 교체 부품·소모품 1~3개 (예: "임펠러 1개")' +
    (image ? '\n첨부한 사진(기관실·부품 사진)도 함께 판단하세요.' : '') +
    crewGuide +
    '\n\n부품 목록:\n' +
    PART_GUIDE +
    '\n\n증상: ' +
    (text?.trim() || '(말로 설명한 증상 없음, 사진만 보고 판단)')
  const parts = [{ text: prompt }]
  if (image) parts.unshift({ inlineData: { mimeType: image.mimeType, data: image.base64 } })
  const res = await ai.models.generateContent({
    model,
    contents: [{ role: 'user', parts }],
    config: { responseMimeType: 'application/json', responseSchema: schemaFor(lang) },
  })
  return normalizeResult(JSON.parse(res.text), lang)
}
