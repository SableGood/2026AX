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

  // iOS Safari 등: 사용자 터치 안에서 한 번 말해야 이후 자동 읽기 허용 → 첫 터치 때 빈 음성으로 잠금 해제
  function unlockOnTouch() {
    if (!supported) return () => {}
    const once = () => {
      const u = new SpeechSynthesisUtterance(' ')
      u.volume = 0
      window.speechSynthesis.speak(u)
    }
    window.addEventListener('pointerdown', once, { once: true, capture: true })
    return () => window.removeEventListener('pointerdown', once, { capture: true })
  }

  function stop() {
    if (supported) window.speechSynthesis.cancel()
    setSpeaking(false)
  }

  return { supported, speaking, speak, stop, unlockOnTouch, toggle: (lines) => (speaking ? stop() : speak(lines)) }
}
