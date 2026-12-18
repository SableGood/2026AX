import { supabase } from '../lib/supabase'
import { geminiReady, GEMINI_MODEL } from '../lib/gemini'
import ViewTabs from './ViewTabs'

// 점검원 · 정비소(다크) 화면 상단: 화면 전환 탭 + 제목 · 연결 상태
export default function TopNav({ title }) {
  return (
    <>
      <ViewTabs />
      <header className="topbar">
        <h1 className="brand"><img src="/logo.svg" alt="배탈방지위원회" className="logo" />{title}</h1>
        <span className="status">
          <i className={supabase ? 'dot on' : 'dot'} /> DB
          <i className={geminiReady ? 'dot on' : 'dot'} title={GEMINI_MODEL} /> AI
        </span>
      </header>
    </>
  )
}
