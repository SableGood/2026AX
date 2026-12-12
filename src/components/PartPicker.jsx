import { PARTS, SYSTEMS } from '../lib/parts'

// 계통별 부품 버튼 (부품 ID 는 title 로 표시)
export default function PartPicker({ selectedId, onPick }) {
  return SYSTEMS.map((sys) => (
    <div key={sys} className="group">
      <span className="group-name">{sys}</span>
      <div className="chips">
        {PARTS.filter((p) => p.system === sys).map((p) => (
          <button key={p.id} className={p.id === selectedId ? 'on' : ''} onClick={() => onPick(p.id)} title={p.id}>
            {p.label}
          </button>
        ))}
      </div>
    </div>
  ))
}
