import { partById, SEVERITY } from '../lib/parts'

// 진단 결과. showJson=true 는 점검원 화면 전용
export default function ResultCard({ result, showJson, children }) {
  if (!result) return null
  if (result.error)
    return (
      <div className="card result">
        <p className="error">⚠️ {result.error}</p>
      </div>
    )
  const sev = SEVERITY[result.severity]
  const steps = result.emergency_steps ?? []
  const parts = result.required_parts ?? []
  const hasPhoto = result.visual_finding && result.visual_finding !== '사진 없음'
  return (
    <div className="card result">
      <div className="result-head">
        <b>{partById(result.part_id)?.label ?? result.part_id}</b>
        {sev && <em style={{ background: sev.color }}>위험도 {sev.label}</em>}
      </div>
      {result.offline && (
        <p className="note warn offline-note">📵 오프라인 임시 진단 · 기기 내장 예시 기준 (AI 아님) · 연결되면 다시 진단 권장</p>
      )}
      <p>{result.summary}</p>

      {steps.length > 0 && (
        <div className="block steps">
          <h3>🚨 지금 바로 할 일</h3>
          <ol>
            {steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </div>
      )}

      {hasPhoto && (
        <div className="block">
          <h3>📷 사진 판독</h3>
          <p>{result.visual_finding}</p>
        </div>
      )}

      <div className="block">
        <h3>🔧 정비소 조치</h3>
        <p>{result.action}</p>
        {parts.length > 0 && (
          <ul className="parts">
            {parts.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
        )}
      </div>

      {children}

      {showJson && (
        <details>
          <summary>원본 JSON</summary>
          <pre>{JSON.stringify(result, null, 2)}</pre>
        </details>
      )}
    </div>
  )
}
