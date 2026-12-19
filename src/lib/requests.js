import { supabase } from './supabase'

// 정비소 의뢰 (Supabase 테이블 repair_requests, SQL: supabase/migrations/)
const TABLE = 'repair_requests'

export const STATUS = {
  new: { label: '새 의뢰', color: '#e5483b' },
  accepted: { label: '접수', color: '#e0a526' },
  done: { label: '수리 완료', color: '#3fae6b' },
}

export async function sendRepairRequest({ vessel, vessel_code, part_info, symptom, result, thumb }) {
  if (!supabase) throw new Error('DB 미연결 · VITE_SUPABASE_URL / KEY 확인')
  const row = {
    vessel_name: vessel || '샘플호',
    symptom: symptom?.slice(0, 2000) || null,
    part_id: result.part_id,
    severity: result.severity,
    summary: result.summary,
    action: result.action,
    visual_finding: result.visual_finding,
    emergency_steps: result.emergency_steps ?? [],
    required_parts: result.required_parts ?? [],
    photo_thumb: thumb ?? null,
    sail: ['go', 'check', 'stop'].includes(result.sail) ? result.sail : null,
    // 12/19 선박 DB: 의뢰 시점 선박 · 엔진 · 부품 정보 (정비소 접수함 표시)
    vessel_code: vessel_code ?? null,
    part_info: part_info ?? null,
  }
  let { data, error } = await supabase.from(TABLE).insert(row).select().single()
  // 12/19 컬럼(sail) 적용 전 DB: sail 빼고 다시 전송
  if (error && /vessel_code|part_info/.test(error.message)) {
    delete row.vessel_code
    delete row.part_info
    ;({ data, error } = await supabase.from(TABLE).insert(row).select().single())
  }
  if (error && /sail/.test(error.message)) {
    delete row.sail
    ;({ data, error } = await supabase.from(TABLE).insert(row).select().single())
  }
  if (error) throw new Error('전송 실패 · ' + error.message)
  return data
}

export async function listRequests(limit = 30) {
  if (!supabase) return []
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw new Error(error.message)
  return data
}

export async function setStatus(id, status) {
  const { error } = await supabase.from(TABLE).update({ status }).eq('id', id)
  if (error) throw new Error(error.message)
}

// 12/19 확정 플로우 (컬럼: supabase/migrations/20261219_quote_booking.sql)
//  정비소 견적: quote { note, items: [{ name, price }], total, slots: [ISO], preorder: [부품] }
//  선주 예약:   booking { slot }
//  정비사 확정: confirm { part_id, detail, items, total, next_alert, match }
const needMigration = (e) =>
  /column|schema cache|permission denied/i.test(e.message)
    ? new Error('DB 업데이트 필요 · supabase/migrations/20261219_quote_booking.sql 적용')
    : new Error(e.message)

async function patch(id, values) {
  if (!supabase) throw new Error('DB 미연결 · VITE_SUPABASE_URL / KEY 확인')
  const { data, error } = await supabase.from(TABLE).update(values).eq('id', id).select().single()
  if (error) throw needMigration(error)
  return data
}

export const sendQuote = (id, quote) => patch(id, { status: 'accepted', quote })
export const bookSlot = (id, slot) => patch(id, { booking: { slot, at: new Date().toISOString() } })
export const confirmRepair = (id, confirm) => patch(id, { status: 'done', confirm })

// 선주: 내 의뢰 최신 상태 (새로고침 · 재접속 시)
export async function getRequest(id) {
  if (!supabase) return null
  const { data, error } = await supabase.from(TABLE).select('*').eq('id', id).single()
  if (error) throw new Error(error.message)
  return data
}

// 진행 단계 0~4: 보냄 · 접수 · 견적 · 예약 · 완료
export function stageOf(req) {
  if (!req) return -1
  if (req.status === 'done') return 4
  if (req.booking?.slot) return 3
  if (req.quote) return 2
  if (req.status === 'accepted') return 1
  return 0
}

// 실시간 구독. filter 예: `id=eq.<uuid>` (선주: 내 의뢰 상태만)
export function subscribeRequests(onChange, filter) {
  if (!supabase) return () => {}
  const ch = supabase
    .channel('repair_requests:' + (filter || 'all') + ':' + Math.random().toString(36).slice(2))
    .on('postgres_changes', { event: '*', schema: 'public', table: TABLE, ...(filter ? { filter } : {}) }, (p) =>
      onChange(p),
    )
    .subscribe()
  return () => supabase.removeChannel(ch)
}
