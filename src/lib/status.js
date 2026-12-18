import { getSchedule } from './maintenance'

// 내 배 상태 신호등 (선주가 '오늘 출항해도 되나?' 판단 하나만 받도록)
//   stop  🔴 출항 전 정비: 위험도 높음 진단이 아직 수리 안 됨
//   warn  🟡 점검 필요: 진단 결과 미해결(보통·낮음) 또는 점검 주기 지남
//   ok    🟢 출항 OK: 위 해당 없음 (다음 점검 일정만 안내)
// last: 선박별 마지막 진단 { result, req } (offline.js)
export function vesselStatus(code, last) {
  const sched = getSchedule(code)
  const r = last?.result
  const open = r && !r.error && last?.req?.status !== 'done' ? r : null
  const overdue = sched.filter((m) => m.level === 'over')
  if (open?.severity === 'high') return { level: 'stop', diag: open, sched }
  if (open) return { level: 'warn', diag: open, sched }
  if (overdue.length) return { level: 'warn', maint: overdue[0], sched }
  return { level: 'ok', next: sched[0], sched }
}

export const LIGHT_COLOR = { ok: '#1FA85A', warn: '#F2A900', stop: '#FF0000' }
