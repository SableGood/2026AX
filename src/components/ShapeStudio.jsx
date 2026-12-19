import { useEffect, useState } from 'react'
import Viewer from './Viewer'
import { partById } from '../lib/parts'
import { generateShape, shapeAIReady } from '../lib/shapeAI'
import { removeShape, saveShape, useSavedShapes } from '../lib/customShapes'
import { GEMINI_MODEL } from '../lib/gemini'

const infoOf = (c, p) =>
  [
    c.label ?? partById(c.part_id)?.label,
    p?.installed_model || c.ref_model ? `장착 규격 ${p?.installed_model || c.ref_model}` : null,
    c.spec && c.spec !== '-' ? `규격 ${c.spec}` : null,
    'YANMAR 3YM30AE 장착품',
  ]
    .filter(Boolean)
    .join(' · ')

// 부품 정보 → Gemini → 3D 형태 → 선박 3D 반영 (선박 정보 등록 화면 하단)
// rows: 부품 기준 정보 목록 · parts: 화면에 입력 중인 장착 규격
export default function ShapeStudio({ code, rows, parts }) {
  const [id, setId] = useState('part_oil_filter')
  const [info, setInfo] = useState('')
  const [preview, setPreview] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const [view, setView] = useState('engine')
  const saved = useSavedShapes(code)
  const row = rows.find((c) => c.part_id === id) ?? { part_id: id }
  const label = row.label ?? partById(id)?.label ?? id
  const cur = preview ?? saved[id]

  // 부품을 바꾸면 그 부품의 등록 정보로 입력 칸 채움
  useEffect(() => {
    setInfo(saved[id]?.info ?? infoOf(row, parts[id]))
    setPreview(null)
    setErr(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  async function run() {
    setBusy(true)
    setErr(null)
    try {
      setPreview(await generateShape({ id, label, info }))
    } catch (e) {
      setPreview(null)
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }

  function apply() {
    saveShape(code, id, preview)
    setPreview(null)
  }

  return (
    <section className="r-ai3d">
      <div className="between">
        <small className="lab">AI 3D 부품 형태 · 부품 정보 → Gemini → 선박 3D</small>
        <small className="r-src">{shapeAIReady ? GEMINI_MODEL : 'Gemini 키 없음'}</small>
      </div>
      <div className="r-ai3d-body">
        <div className="r-ai3d-form">
          <label className="s-field">
            부품
            <select value={id} onChange={(e) => setId(e.target.value)}>
              {rows.map((c) => (
                <option key={c.part_id} value={c.part_id}>
                  {(c.label ?? partById(c.part_id)?.label) + (saved[c.part_id] ? ' · AI 형태' : '')}
                </option>
              ))}
            </select>
          </label>
          <label className="s-field">
            부품 정보 (Gemini 입력 · 수정 가능)
            <textarea rows={3} value={info} onChange={(e) => setInfo(e.target.value)} placeholder="예: 오일 필터 · 스핀온 · 지름 76mm · 높이 100mm · 바닥 그립 홈" />
          </label>
          <ol className="r-ai3d-steps">
            <li className="on">부품 정보</li>
            <li className={busy || cur ? 'on' : ''}>Gemini 형태 JSON</li>
            <li className={cur ? 'on' : ''}>검증 · 자리 맞춤</li>
            <li className={saved[id] && !preview ? 'on' : ''}>선박 3D 반영</li>
          </ol>
          <div className="btns">
            <button className="s-cta" onClick={run} disabled={busy || !shapeAIReady || !info.trim()}>
              {busy ? 'Gemini 생성 중…' : preview || saved[id] ? '🤖 다시 생성' : '🤖 3D 형태 생성'}
            </button>
          </div>
          {preview && (
            <div className="r-ai3d-res">
              <b>미리보기 · {preview.summary || label}</b>
              <small>
                조각 {preview.primitives.length}개
                {preview.real_size_mm?.some(Boolean) ? ` · 실물 ${preview.real_size_mm.map(Math.round).join('×')}mm` : ''} · {(preview.ms / 1000).toFixed(1)}초
              </small>
              <div className="btns">
                <button className="s-cta" onClick={apply} disabled={!code}>
                  ✅ {code ? `${code} 선박 3D에 적용` : '선박 코드 먼저'}
                </button>
                <button className="s-ghost" onClick={() => setPreview(null)}>
                  취소
                </button>
              </div>
            </div>
          )}
          {!preview && saved[id] && (
            <div className="r-ai3d-res done">
              <b>적용됨 · {saved[id].summary || label}</b>
              <small>
                선주 화면 · 정비소 화면 3D에 반영 · 조각 {saved[id].primitives.length}개 · {new Date(saved[id].at).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </small>
              <button className="s-ghost" onClick={() => removeShape(code, id)}>
                ↩ 기본 형태로
              </button>
            </div>
          )}
          {err && <p className="s-warn">생성 실패 · 기본 형태 유지 · {err}</p>}
        </div>
        <div className="r-ai3d-view">
          <Viewer vessel={code} shapeOverride={preview ? { [id]: preview } : null} selectedId={id} view={view} setView={setView} onPick={setId} light hint={false} zoom />
        </div>
      </div>
    </section>
  )
}
