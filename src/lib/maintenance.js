// 교체·점검주기 알림 (부품별 주기 · 마지막 정비일 → D-day)
// 대회 데모용 더미 주기 · 실제 값은 엔진 매뉴얼 기준으로 교체 예정
// 기록: 기기 localStorage 'maint-log:{선박코드}' { [항목 id]: 마지막 정비 ISO 날짜, _inspect: 최근 정기점검 }
import { vesselByCode } from './vessels'
import { cachedCatalog, cachedVessel } from './fleet'

// 교체 항목 = 선박 DB(vessel_parts) 마지막 교체일 · 부품 DB 교체 주기 사용 → '내 배 부품' 목록과 같은 D-day
// 청소 · 점검 항목 = 기기 기록(더미 주기)
const REPLACE = { oil: 'part_oil_filter', fuel: 'part_fuel_filter', impeller: 'part_water_pump' }
function dbReplace(code) {
  const v = cachedVessel(code || '')
  if (!v?.parts?.length) return {}
  const cat = cachedCatalog()
  const out = {}
  for (const [id, pid] of Object.entries(REPLACE)) {
    const vp = v.parts.find((p) => p.part_id === pid)
    const months = vp?.replace_months ?? cat.find((c) => c.part_id === pid)?.replace_months
    if (vp?.last_replaced && months) out[id] = { last: vp.last_replaced, months }
  }
  return out
}

const keyOf = (code) => 'maint-log:' + (code || 'default')
const DAY = 86400000

// ago: 처음 열었을 때 '마지막 정비'를 며칠 전으로 둘지 (데모에서 지남 · 임박 · 여유가 고루 보이도록)
export const MAINT_ITEMS = [
  {
    id: 'strainer', part_id: 'part_sea_strainer', every: 30, ago: 33,
    label: { ko: '해수 스트레이너 청소', en: 'Clean sea strainer', vi: 'Vệ sinh lọc nước biển', id: 'Bersihkan saringan air laut' },
  },
  {
    id: 'bilge', part_id: 'part_bilge_pump', every: 30, ago: 28,
    label: { ko: '빌지 펌프 작동 점검', en: 'Test bilge pump', vi: 'Kiểm tra bơm la canh', id: 'Tes pompa bilga' },
  },
  {
    id: 'oil', part_id: 'part_oil_filter', every: 90, ago: 83,
    label: { ko: '엔진오일 · 오일 필터 교체', en: 'Change engine oil & filter', vi: 'Thay nhớt & lọc nhớt', id: 'Ganti oli & filter oli' },
  },
  {
    id: 'belt', part_id: 'part_alternator_belt', every: 90, ago: 40,
    label: { ko: '발전기 벨트 장력 점검', en: 'Check alternator belt', vi: 'Kiểm tra dây curoa máy phát', id: 'Cek sabuk alternator' },
  },
  {
    id: 'battery', part_id: 'part_battery', every: 60, ago: 20,
    label: { ko: '배터리 단자 · 전압 점검', en: 'Check battery terminals', vi: 'Kiểm tra cọc ắc quy', id: 'Cek terminal aki' },
  },
  {
    id: 'fuel', part_id: 'part_fuel_filter', every: 180, ago: 150,
    label: { ko: '연료 필터 교체', en: 'Replace fuel filter', vi: 'Thay lọc nhiên liệu', id: 'Ganti filter solar' },
  },
  {
    id: 'impeller', part_id: 'part_water_pump', every: 360, ago: 300,
    label: { ko: '냉각수 펌프 임펠러 교체', en: 'Replace water pump impeller', vi: 'Thay cánh bơm nước', id: 'Ganti impeler pompa air' },
  },
]

const today = () => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

function readLog(code) {
  try {
    const log = JSON.parse(localStorage.getItem(keyOf(code)))
    if (log && typeof log === 'object') return log
  } catch {
    /* 없음 · 손상 → 새로 만듦 */
  }
  // 첫 실행: 더미 마지막 정비일 생성 후 저장
  const t = today().getTime()
  const shift = vesselByCode(code)?.shift ?? 0
  const log = Object.fromEntries(MAINT_ITEMS.map((m) => [m.id, new Date(t - Math.max(0, m.ago + shift) * DAY).toISOString()]))
  writeLog(code, log)
  return log
}

function writeLog(code, log) {
  try {
    localStorage.setItem(keyOf(code), JSON.stringify(log))
  } catch {
    /* 저장 실패 무시 */
  }
}

// D-day 순 정렬 (지난 것 → 임박 → 여유)
// { ...item, last, due, dday, since, level: 'over' | 'soon' | 'ok' }
export function getSchedule(code) {
  const log = readLog(code)
  const db = dbReplace(code)
  const t = today().getTime()
  return MAINT_ITEMS.map((m0) => {
    const r = db[m0.id]
    // DB 교체일 vs 이 기기에서 '완료' 누른 날 → 더 최근 값
    const doneAt = log['done:' + m0.id]
    const lastIso = r ? (doneAt && doneAt > new Date(r.last).toISOString() ? doneAt : r.last) : (log[m0.id] ?? new Date(t).toISOString())
    const m = r ? { ...m0, every: r.months * 30, months: r.months, fromDb: true } : m0
    const last = new Date(lastIso)
    last.setHours(0, 0, 0, 0)
    let due = last.getTime() + m.every * DAY
    if (r) {
      const d = new Date(last)
      d.setMonth(d.getMonth() + r.months)
      due = d.getTime()
    }
    const dday = Math.round((due - t) / DAY)
    const since = Math.round((t - last.getTime()) / DAY)
    const level = dday < 0 ? 'over' : dday <= 7 ? 'soon' : 'ok'
    return { ...m, last: last.toISOString(), due: new Date(due).toISOString(), dday, since, level }
  }).sort((a, b) => a.dday - b.dday)
}

// 정비 완료 기록 → 오늘부터 다음 주기 시작
export function markDone(code, id) {
  const log = readLog(code)
  log[id] = today().toISOString()
  log['done:' + id] = log[id]
  writeLog(code, log)
}

// 점검원 정기점검 완료: 전 항목 오늘로 · 점검일 기록
export function markInspected(code) {
  const t = today().toISOString()
  const log = Object.fromEntries(MAINT_ITEMS.map((m) => [m.id, t]))
  log._inspect = new Date().toISOString()
  writeLog(code, log)
}
export const lastInspection = (code) => readLog(code)._inspect ?? null

// 진단된 부품의 정비 기록 (결과 화면 '마지막 정비 N일 전')
export const scheduleForPart = (code, partId) => getSchedule(code).find((m) => m.part_id === partId) ?? null
