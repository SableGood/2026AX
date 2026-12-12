import { supabase } from './supabase'

// 정비소 의뢰 (Supabase 테이블 repair_requests, SQL: supabase/migrations/)
const TABLE = 'repair_requests'

export const STATUS = {
  new: { label: '새 의뢰', color: '#e5483b' },
  accepted: { label: '접수', color: '#e0a526' },
  done: { label: '수리 완료', color: '#3fae6b' },
}

export async function sendRepairRequest({ vessel, symptom, result, thumb }) {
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
  }
  const { data, error } = await supabase.from(TABLE).insert(row).select().single()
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
