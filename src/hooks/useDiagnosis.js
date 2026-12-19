import { useRef, useState } from 'react'
import { analyzeSymptom, geminiReady } from '../lib/gemini'
import { mockAnalyze, SAMPLES } from '../lib/samples'
import { compressImage } from '../lib/image'
import { useSpeech } from './useSpeech'
import { isNetworkError } from '../lib/offline'
import { langByCode } from '../lib/i18n'
import { applySafety } from '../lib/safety'

// 통신 두절 시: 기기에 내장된 증상 예시로 임시 진단 (AI 아님 · 화면에 표시)
async function offlineAnalyze(text, photo, lang) {
  const r = await mockAnalyze(text, photo, lang)
  return { ...r, mock: false, offline: true, visual_finding: photo ? '오프라인 · 사진 판독 불가' : r.visual_finding }
}

// ?mock=1 이면 AI 키가 있어도 샘플 결과 사용 (시연·테스트용)
export const forceMock = typeof location !== 'undefined' && new URLSearchParams(location.search).has('mock')
export const MOCK_MODE = forceMock || !geminiReady

// 증상 입력(글·음성·사진) → AI 진단 결과. 선주 화면 · 점검원 화면 공용
// initialText: 점검원 화면은 예시 1을 미리 채움, 선주 화면은 빈칸 + '증상 선택'
// lang: 선원 언어 (음성 인식 언어 + AI 결과 번역)
export function useDiagnosis(onResult, initialText = SAMPLES[0].text, initialResult = null, lang = 'ko') {
  const [symptom, setSymptom] = useState(initialText)
  const [picked, setPicked] = useState([]) // 선택한 고정 증상 인덱스 (중복 선택)
  const [result, setResult] = useState(initialResult)
  const [busy, setBusy] = useState(false)
  const [photo, setPhoto] = useState(null) // compressImage() 결과
  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoError, setPhotoError] = useState(null)
  const fileRef = useRef(null)
  const speech = useSpeech(setSymptom, langByCode(lang).speech)

  function togglePick(i) {
    setPicked((cur) => (cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i].sort((a, b) => a - b)))
  }

  // AI 로 보낼 최종 증상: 선택한 고정 증상 + 직접 입력/음성
  const fullText = [...picked.map((i) => SAMPLES[i].text), symptom.trim()].filter(Boolean).join('. ')

  async function run() {
    setBusy(true)
    setResult(null)
    try {
      if (speech.listening) speech.stop()
      let json
      if (MOCK_MODE) json = await mockAnalyze(fullText, photo, lang)
      else if (!navigator.onLine) json = await offlineAnalyze(fullText, photo, lang)
      else {
        try {
          json = await analyzeSymptom(fullText, photo, lang)
        } catch (e) {
          if (!isNetworkError(e)) throw e
          json = await offlineAnalyze(fullText, photo, lang)
        }
      }
      // 안전 규칙: AI·샘플·오프라인 결과 모두 같은 규칙으로 신호등 상향 (하향 없음)
      json = applySafety(json, fullText, lang)
      setResult(json)
      onResult?.(json, fullText)
    } catch (e) {
      setResult({ error: e.message })
    } finally {
      setBusy(false)
    }
  }

  function toggleMic() {
    if (speech.listening) speech.stop()
    else speech.start(symptom)
  }

  async function onPhoto(e) {
    const file = e.target.files?.[0]
    e.target.value = '' // 같은 사진을 다시 골라도 동작하도록
    if (!file) return
    setPhotoError(null)
    setPhotoBusy(true)
    try {
      setPhoto(await compressImage(file))
    } catch (err) {
      setPhotoError(err.message)
    } finally {
      setPhotoBusy(false)
    }
  }

  const canRun = !busy && !photoBusy && Boolean(fullText || photo)

  return {
    symptom, setSymptom, picked, togglePick, fullText, result, setResult, busy, run, canRun,
    photo, setPhoto, photoBusy, photoError, onPhoto, fileRef,
    speech, toggleMic,
  }
}
