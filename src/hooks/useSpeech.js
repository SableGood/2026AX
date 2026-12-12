import { useEffect, useRef, useState } from 'react'

// 브라우저 내장 음성 인식(Web Speech API). 기획 문서대로 무료 · 한국어(ko-KR).
// Chrome(안드로이드·PC), Edge, iOS Safari 14.5+ 에서 동작합니다.
// 카카오톡 인앱 브라우저·Firefox 등 지원하지 않는 곳에서는 supported=false 가 됩니다.
const Recognition =
  typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null

const ERRORS = {
  'not-allowed': '마이크 권한이 꺼져 있어요. 주소창의 자물쇠 아이콘에서 마이크를 허용해 주세요.',
  'service-not-allowed': '이 브라우저에서는 음성 인식을 쓸 수 없어요. Chrome 이나 Safari 로 열어 주세요.',
  'no-speech': '말소리가 들리지 않았어요. 다시 눌러서 말해 주세요.',
  'audio-capture': '마이크를 찾을 수 없어요.',
  network: '음성 인식 서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.',
}

// onText(전체 텍스트) 가 말하는 도중에도 계속 불려서 입력창이 실시간으로 바뀝니다.
// baseText: 녹음 시작 시점에 입력창에 이미 있던 글 (그 뒤에 이어 붙입니다)
export function useSpeech(onText) {
  const [listening, setListening] = useState(false)
  const [error, setError] = useState(null)
  const recRef = useRef(null)
  const onTextRef = useRef(onText)
  onTextRef.current = onText

  useEffect(() => () => recRef.current?.abort(), [])

  function start(baseText = '') {
    if (!Recognition) {
      setError('이 브라우저는 음성 입력을 지원하지 않아요. Chrome 이나 Safari 로 열어 주세요.')
      return
    }
    setError(null)
    const rec = new Recognition()
    rec.lang = 'ko-KR'
    rec.interimResults = true // 말하는 중간 결과도 받기 → 실시간 표시
    rec.continuous = true // 잠깐 멈춰도 끊지 않기 (정지 버튼으로 끝냄)
    rec.maxAlternatives = 1

    const base = baseText.trim() ? baseText.trim() + ' ' : ''
    rec.onresult = (e) => {
      let text = ''
      for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript
      onTextRef.current(base + text.trim())
    }
    rec.onerror = (e) => {
      if (e.error !== 'aborted') setError(ERRORS[e.error] || `음성 인식 오류: ${e.error}`)
    }
    rec.onend = () => {
      setListening(false)
      recRef.current = null
    }

    try {
      rec.start()
      recRef.current = rec
      setListening(true)
    } catch (err) {
      setError(err.message)
    }
  }

  function stop() {
    recRef.current?.stop() // 마지막 결과를 받은 뒤 onend 로 끝납니다
  }

  return { supported: Boolean(Recognition), listening, error, start, stop }
}
