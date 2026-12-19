// 선박 · 부품 DB (Supabase) · SQL: supabase/migrations/20261219_vessels_parts*.sql
//  parts_catalog  부품 기준 정보 (규격 · 점검/교체 주기 · 제주 수급)
//  vessels        선박 등록 (KOMSA 검사원 · 정비소 입력)
//  vessel_parts   선박별 장착 부품 (실제 규격 · 마지막 교체일)
// 마지막으로 받은 값은 기기에 저장 → 바다(오프라인)에서도 표시
import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { VESSELS } from './vessels'
import { partById } from './parts'

const DAY = 86400000
const CACHE = { catalog: 'db:parts-catalog', vessel: (c) => 'db:vessel:' + c.toUpperCase() }

function readCache(key) {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    return null
  }
}
function writeCache(key, v) {
  try {
    localStorage.setItem(key, JSON.stringify(v))
  } catch {
    /* 저장 실패 무시 */
  }
}

const needDb = () => {
  if (!supabase) throw new Error('DB 미연결 · VITE_SUPABASE_URL / KEY 확인')
}
const dbError = (e) =>
  /relation|does not exist|schema cache/i.test(e.message)
    ? new Error('DB 업데이트 필요 · supabase/migrations/20261219_vessels_parts.sql 적용')
    : new Error(e.message)

// 앱 선박 형식 (기존 vessels.js 와 같은 키 + 등록 정보)
export function toVessel(row) {
  return {
    code: row.code,
    name: row.name,
    ton: row.ton != null ? Number(row.ton) : '-',
    port: row.port ?? '',
    owner: row.owner_name ?? '',
    shift: VESSELS.find((v) => v.code === row.code)?.shift ?? 0,
    db: row,
  }
}

// ---------- 부품 기준 정보 ----------
export async function fetchCatalog() {
  needDb()
  const { data, error } = await supabase.from('parts_catalog').select('*')
  if (error) throw dbError(error)
  writeCache(CACHE.catalog, data)
  return data
}
export const cachedCatalog = () => readCache(CACHE.catalog) ?? []

// ---------- 선박 ----------
export async function listVessels() {
  needDb()
  const { data, error } = await supabase.from('vessels').select('*').order('created_at')
  if (error) throw dbError(error)
  return data
}

// 선박 + 장착 부품 (+ 기준 정보 합침)
export async function fetchVessel(code) {
  needDb()
  const [v, p, c] = await Promise.all([
    supabase.from('vessels').select('*').ilike('code', code).maybeSingle(),
    supabase.from('vessel_parts').select('*').ilike('vessel_code', code),
    supabase.from('parts_catalog').select('*'),
  ])
  const err = v.error || p.error || c.error
  if (err) throw dbError(err)
  if (c.data) writeCache(CACHE.catalog, c.data)
  if (!v.data) return null
  const out = { vessel: v.data, parts: p.data ?? [], at: new Date().toISOString() }
  writeCache(CACHE.vessel(code), out)
  return out
}
export const cachedVessel = (code) => readCache(CACHE.vessel(code))

// 저장 (등록 · 수정) · parts: [{ part_id, installed_model, last_replaced, replace_months, note }]
export async function saveVessel(row, parts, prevCode) {
  needDb()
  const clean = Object.fromEntries(Object.entries(row).filter(([k]) => !['created_at', 'updated_at'].includes(k)))
  let res
  if (prevCode && prevCode !== clean.code) res = await supabase.from('vessels').update(clean).eq('code', prevCode).select().single()
  else res = await supabase.from('vessels').upsert(clean, { onConflict: 'code' }).select().single()
  if (res.error) throw dbError(res.error)
  const code = res.data.code
  const keep = parts.map((p) => p.part_id)
  if (parts.length) {
    const { error } = await supabase
      .from('vessel_parts')
      .upsert(parts.map((p) => ({ ...p, vessel_code: code, last_replaced: p.last_replaced || null, replace_months: p.replace_months ? Number(p.replace_months) : null })), {
        onConflict: 'vessel_code,part_id',
      })
    if (error) throw dbError(error)
  }
  // 체크 해제한 부품 행 삭제
  let del = supabase.from('vessel_parts').delete().eq('vessel_code', code)
  if (keep.length) del = del.not('part_id', 'in', `(${keep.join(',')})`)
  const { error: delErr } = await del
  if (delErr) throw dbError(delErr)
  return res.data
}

export async function markInspectedDb(code) {
  needDb()
  const { data, error } = await supabase.from('vessels').update({ inspected_at: new Date().toISOString() }).eq('code', code).select().single()
  if (error) throw dbError(error)
  return data
}

// ---------- 계산 ----------
// 장착 부품 + 기준 정보 → 화면용 { part_id, label, model, spec, cycle, last, next, dday, level, ... }
export function mergePart(vp, catalog) {
  const c = catalog.find((x) => x.part_id === vp.part_id) ?? {}
  const months = vp.replace_months ?? c.replace_months ?? null
  let next = null
  let dday = null
  if (vp.last_replaced && months) {
    const d = new Date(vp.last_replaced)
    d.setMonth(d.getMonth() + months)
    next = d.toISOString().slice(0, 10)
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    dday = Math.round((d.getTime() - today.getTime()) / DAY)
  }
  return {
    part_id: vp.part_id,
    label: c.label ?? partById(vp.part_id)?.label ?? vp.part_id,
    system: c.system ?? partById(vp.part_id)?.system,
    model: vp.installed_model || c.ref_model || null,
    ref_model: c.ref_model ?? null,
    spec: c.spec ?? null,
    cycle: vp.replace_months ? `${vp.replace_months}개월 (선박별 설정)` : (c.replace_cycle ?? null),
    months,
    hours: c.replace_hours ?? null,
    check_daily: c.check_daily ?? null,
    check_regular: c.check_regular ?? null,
    check_points: c.check_points ?? null,
    jeju_stock: c.jeju_stock ?? null,
    jeju_supplier: c.jeju_supplier ?? null,
    lead_time: c.lead_time ?? null,
    price_range: c.price_range ?? null,
    supply_type: c.supply_type ?? null,
    verified: Boolean(c.verified),
    last: vp.last_replaced ?? null,
    next,
    dday,
    level: dday == null ? 'na' : dday < 0 ? 'over' : dday <= 30 ? 'soon' : 'ok',
    note: vp.note ?? null,
  }
}

// 정비소로 넘기는 스냅샷 (repair_requests.part_info)
export function snapshot(data, partId) {
  if (!data?.vessel) return null
  const v = data.vessel
  const catalog = cachedCatalog()
  const vp = data.parts.find((p) => p.part_id === partId)
  const p = vp ? mergePart(vp, catalog) : catalog.find((c) => c.part_id === partId) ? mergePart({ part_id: partId }, catalog) : null
  return {
    vessel: {
      code: v.code, name: v.name, kind: v.kind, ton: v.ton, port: v.port, owner: v.owner_name, phone: v.owner_phone,
      reg_org: v.reg_org_name, reg_type: v.reg_org_type,
    },
    engine: { model: v.engine_model, hp: v.engine_hp, year: v.engine_year, hours: v.engine_hours },
    part: p && {
      part_id: p.part_id, label: p.label, installed: Boolean(vp), model: p.model, spec: p.spec, cycle: p.cycle,
      last: p.last, next: p.next, dday: p.dday, jeju_stock: p.jeju_stock, lead_time: p.lead_time,
      price_range: p.price_range, supplier: p.jeju_supplier, verified: p.verified,
    },
    at: new Date().toISOString(),
  }
}

// ---------- 화면용 훅 ----------
// 선주 화면: 주소 /v/{code} → 기기 저장본 먼저 · DB 응답 오면 갱신
export function useVesselData(code) {
  const [data, setData] = useState(() => (code ? cachedVessel(code) : null))
  const [state, setState] = useState(supabase && code ? 'loading' : 'off') // loading | ok | none | error | off
  useEffect(() => {
    if (!supabase || !code) return
    let alive = true
    fetchVessel(code)
      .then((d) => {
        if (!alive) return
        setData(d)
        setState(d ? 'ok' : 'none')
      })
      .catch(() => alive && setState('error'))
    return () => {
      alive = false
    }
  }, [code])
  const catalog = cachedCatalog()
  const parts = data ? data.parts.map((p) => mergePart(p, catalog)) : []
  return { data, parts, state }
}
