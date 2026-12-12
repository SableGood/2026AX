import { supabase } from '../lib/supabase'
import { geminiReady, GEMINI_MODEL } from '../lib/gemini'

// 정비소 · 점검원(다크) 화면 상단 바
export default function TopNav({ title, live }) {
  const hash = typeof location !== 'undefined' ? location.hash : ''
  return (
    <header className="topbar">
      <h1>{title}</h1>
      <nav className="nav">
        <a href="#/" className={hash === '' || hash === '#/' ? 'on' : ''}>선주</a>
        <a href="#/shop" className={hash === '#/shop' ? 'on' : ''}>정비소</a>
        <a href="#/setup" className={hash === '#/setup' ? 'on' : ''}>점검원</a>
      </nav>
      <span className="status">
        <i className={supabase ? (live === false ? 'dot warn' : 'dot on') : 'dot'} /> DB
        <i className={geminiReady ? 'dot on' : 'dot'} title={GEMINI_MODEL} /> AI
      </span>
    </header>
  )
}
