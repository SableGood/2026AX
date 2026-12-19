import { supabase } from '../lib/supabase'
import { geminiReady, GEMINI_MODEL } from '../lib/gemini'
import { Link } from '../lib/router'

// 정비소 · 선박 정보 등록 화면 상단: 배탈 로고 · 화면 이름 · 연결 상태 (역할 선택 탭 없음)
export default function TopNav({ title }) {
  return (
    <header className="topbar vt-top">
      <Link to="/" className="vt-brand">
        <img src="/vetali.webp" alt="" />
        배탈 <small>Vetal</small>
      </Link>
      <h1>{title}</h1>
      <span className="status">
        <i className={supabase ? 'dot on' : 'dot'} /> DB
        <i className={geminiReady ? 'dot on' : 'dot'} title={GEMINI_MODEL} /> AI
      </span>
    </header>
  )
}
