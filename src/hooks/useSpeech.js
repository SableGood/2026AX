import { useEffect, useRef, useState } from 'react'

// 브라우저 내장 음성 인식(Web Speech API). 기본 ko-KR, 선원 언어 선택 시 en-US · vi-VN · id-ID
// 지원: Chrome(안드로이드·PC), Edge, iOS Safari 14.5+
// 미지원: 카카오톡 인앱 브라우저, Firefox 등 → supported=false
//
// 안드로이드 Chrome 주의점 (PR 5에서 수정)
// - continuous=true 이면 results 배열에 앞 내용이 누적된 문장이 여러 개 들어옴
//   예) ['엔진', '엔진 시동', '엔진 시동 걸 때'] → 전부 이어 붙이면 '엔진엔진 시동엔진 시동 걸 때'
// - 그래서 안드로이드는 continuous=false 로 한 문장씩 받고, 끝나면 자동 재시작
// - 다른 브라우저도 mergeResults()로 겹치는 조각을 정리
const Recognition =
  typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null
const IS_ANDROID = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent)

const ERRORS = {
  'not-allowed': '마이크 권한 꺼짐 · 주소창 자물쇠 아이콘에서 마이크 허용',
  'service-not-allowed': '이 브라우저는 음성 인식 불가 · Chrome / Safari 로 열기',
  'no-speech': '말소리 없음 · 버튼 다시 누르고 말하기',
  'audio-capture': '마이크 없음',
  network: '음성 인식 서버 연결 실패 · 인터넷 확인',
}

const norm = (s) => s.replace(/\s+/g, '')

// results 조각들을 한 문장으로 합침.
// 새 조각이 지금까지 합친 글로 시작하면(누적형) 덮어쓰고, 아니면 이어 붙임.
export function mergeResults(pieces) {
  let out = ''
  for (const raw of pieces) {
    const t = raw.trim()
    if (!t) continue
    if (!out || norm(t).startsWith(norm(out))) out = t
    else if (norm(out).endsWith(norm(t))) continue
    else out += ' ' + t
  }
  return out
}

// onText(전체 텍스트): 말하는 도중에도 계속 호출 → 입력창 실시간 갱신
// start(baseText): 녹음 시작 시 입력창에 있던 글 뒤에 이어 붙임
export function useSpeech(onText, lang = 'ko-KR') {
  const [listening, setListening] = useState(false)
  const [error, setError] = useState(null)
  const recRef = useRef(null)
  const wantRef = useRef(false) // 사용자가 '멈춤'을 누르기 전까지 true
  const committedRef = useRef('') // 확정된 글 (이전 문장들)
  const onTextRef = useRef(onText)
  onTextRef.current = onText

  useEffect(
    () => () => {
      wantRef.current = false
      recRef.current?.abort()
    },
    [],
  )

  const join = (a, b) => [a, b].filter(Boolean).join(' ')

  function session() {
    const rec = new Recognition()
    rec.lang = lang
    rec.interimResults = true // 중간 결과 → 실시간 표시
    rec.continuous = !IS_ANDROID
    rec.maxAlternatives = 1

    let current = '' // 이번 세션에서 들은 글
    rec.onresult = (e) => {
      const pieces = []
      for (let i = 0; i < e.results.length; i++) pieces.push(e.results[i][0].transcript)
      current = mergeResults(pieces)
      onTextRef.current(join(committedRef.current, current))
    }
    rec.onerror = (e) => {
      if (e.error === 'no-speech' && IS_ANDROID && committedRef.current) return // 문장 사이 쉼 → 재시작으로 계속
      if (e.error !== 'aborted') setError(ERRORS[e.error] || `음성 인식 오류: ${e.error}`)
      wantRef.current = false
    }
    rec.onend = () => {
      committedRef.current = join(committedRef.current, current)
      onTextRef.current(committedRef.current)
      if (wantRef.current) {
        try {
          recRef.current = session()
          recRef.current.start()
          return
        } catch {
          /* 재시작 실패 → 아래에서 종료 */
        }
      }
      wantRef.current = false
      recRef.current = null
      setListening(false)
    }
    return rec
  }

  function start(baseText = '') {
    if (!Recognition) {
      setError('이 브라우저는 음성 입력 미지원 · Chrome / Safari 로 열기')
      return
    }
    setError(null)
    committedRef.current = baseText.trim()
    wantRef.current = true
    try {
      recRef.current = session()
      recRef.current.start()
      setListening(true)
    } catch (err) {
      wantRef.current = false
      setError(err.message)
    }
  }

  function stop() {
    wantRef.current = false
    recRef.current?.stop() // 마지막 결과 받은 뒤 onend 에서 종료
  }

  return { supported: Boolean(Recognition), listening, error, start, stop }
}
