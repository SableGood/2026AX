import { useEffect, useState } from 'react'

// AI 음성 출력 (Web Speech API speechSynthesis) · 선택 언어 목소리로 읽기
// speechLang: 'ko-KR' | 'en-US' | 'vi-VN' | 'id-ID'
export function useSpeak(speechLang) {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window
  const [speaking, setSpeaking] = useState(false)

  // 화면 이동 · 언어 변경 시 읽기 중단
  useEffect(() => () => supported && window.speechSynthesis.cancel(), [supported, speechLang])

  function pickVoice() {
    const list = window.speechSynthesis.getVoices()
    const base = speechLang.split('-')[0]
    return list.find((v) => v.lang === speechLang) ?? list.find((v) => v.lang?.replace('_', '-').startsWith(base)) ?? null
  }

  function speak(lines) {
    if (!supported) return
    const synth = window.speechSynthesis
    synth.cancel()
    const parts = (Array.isArray(lines) ? lines : [lines]).filter(Boolean)
    if (!parts.length) return
    const voice = pickVoice()
    parts.forEach((text, i) => {
      const u = new SpeechSynthesisUtterance(String(text).replace(/[·→]/g, ', '))
      u.lang = speechLang
      if (voice) u.voice = voice
      u.rate = 0.95
      if (i === 0) u.onstart = () => setSpeaking(true)
      if (i === parts.length - 1) {
        u.onend = () => setSpeaking(false)
        u.onerror = () => setSpeaking(false)
      }
      synth.speak(u)
    })
  }

  function stop() {
    if (supported) window.speechSynthesis.cancel()
    setSpeaking(false)
  }

  return { supported, speaking, speak, stop, toggle: (lines) => (speaking ? stop() : speak(lines)) }
}
