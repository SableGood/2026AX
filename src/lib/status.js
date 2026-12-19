import { getSchedule } from './maintenance'
import { sailOf } from './gemini'

// 내 배 상태 신호등 (기존 점검·교체 알림 통합 · 선주는 '오늘 나가도 되나' 하나만 판단)
//   ok    🟢 운항 지장 없음
//   warn  🟡 점검 주기 도래(지남 · 7일 이내) 또는 정비소 점검 필요 진단(sail=check)
//   stop  🔴 운항 불가 · 견인 필요 진단(sail=stop)
// 진단은 정비소 '수리 완료' 또는 선주 '해결됨' 전까지 유지 · sail=go 진단은 신호등에 영향 없음
// last: 선박별 마지막 진단 { result, req } (offline.js)
export function vesselStatus(code, last) {
  const sched = getSchedule(code)
  const r = last?.result
  const open = r && !r.error && !last?.resolved && last?.req?.status !== 'done' && sailOf(r) !== 'go' ? r : null
  // 빨강 유지: 앞선 빨강 진단이 해결 전이면 다음 진단이 노랑이어도 빨강 (OwnerView openStop)
  const hold = !last?.resolved && last?.hold?.result && sailOf(last.hold.result) === 'stop' ? last.hold.result : null
  const due = sched.filter((m) => m.level !== 'ok') // 지남 → 임박 순
  const reasons = [
    ...(hold ? [{ kind: 'diag', diag: hold, held: true }] : []),
    ...(open ? [{ kind: 'diag', diag: open }] : []),
    ...due.map((m) => ({ kind: 'maint', maint: m })),
  ]
  const level = hold || (open && sailOf(open) === 'stop') ? 'stop' : reasons.length ? 'warn' : 'ok'
  return { level, reasons, diag: open ?? hold, hold, sched, next: sched[0] }
}

export const LIGHT_COLOR = { ok: '#1FA85A', warn: '#F2A900', stop: '#FF0000' }
export const SAIL_LEVEL = { go: 'ok', check: 'warn', stop: 'stop' }
