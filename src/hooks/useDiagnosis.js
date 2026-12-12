import { useRef, useState } from 'react'
import { analyzeSymptom, geminiReady } from '../lib/gemini'
import { mockAnalyze, SAMPLES } from '../lib/samples'
import { compressImage } from '../lib/image'
import { useSpeech } from './useSpeech'

// ?mock=1 이면 AI 키가 있어도 샘플 결과 사용 (시연·테스트용)
export const forceMock = typeof location !== 'undefined' && new URLSearchParams(location.search).has('mock')
export const MOCK_MODE = forceMock || !geminiReady

// 증상 입력(글·음성·사진) → AI 진단 결과. 선주 화면 · 점검원 화면 공용
// initialText: 점검원 화면은 예시 1을 미리 채움, 선주 화면은 빈칸 + '증상 선택'
export function useDiagnosis(onResult, initialText = SAMPLES[0].text) {
  const [symptom, setSymptom] = useState(initialText)
  const [picked, setPicked] = useState([]) // 선택한 고정 증상 인덱스 (중복 선택)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [photo, setPhoto] = useState(null) // compressImage() 결과
  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoError, setPhotoError] = useState(null)
  const fileRef = useRef(null)
  const speech = useSpeech(setSymptom)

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
      const json = MOCK_MODE ? await mockAnalyze(fullText, photo) : await analyzeSymptom(fullText, photo)
      setResult(json)
      onResult?.(json)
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
