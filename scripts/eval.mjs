// AI 진단 정확도 평가 (평가셋 eval/cases.json → 실제 Gemini 호출 → 자동 채점)
//
// 실행 (프로젝트 폴더에서):
//   npm run eval                 → 개선 전/후 프롬프트 비교 (Gemini 호출 약 72회, 1~3분)
//   npm run eval -- --rules-only → 안전 규칙만 채점 (Gemini 호출 없음, 키 불필요)
//   npm run eval -- --runs 3     → 같은 문장 3번씩 (AI 답 흔들림까지 반영)
//
// API 키: .env.local 의 VITE_GEMINI_API_KEY 를 그대로 읽음 (또는 환경변수 GEMINI_API_KEY)
// 결과: eval/results/latest.md (발표용 표) · eval/results/<시각>.json (원본)
//
// 비교하는 4가지 설정
//   A 기존 프롬프트 (AI만)          = 매뉴얼 넣기 전
//   B 기존 프롬프트 + 안전 규칙
//   C 매뉴얼 프롬프트 (AI만)        = 부품별 매뉴얼 요약 추가
//   D 매뉴얼 프롬프트 + 안전 규칙   = 현재 앱 (최종)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { GoogleGenAI } from '@google/genai'
import { buildPrompt, normalizeResult, schemaFor } from '../src/lib/prompt.js'
import { applySafety, matchRules } from '../src/lib/safety.js'
import { partById } from '../src/lib/parts.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const flag = (name) => args.includes('--' + name)
const opt = (name, def) => {
  const i = args.indexOf('--' + name)
  return i >= 0 && args[i + 1] ? args[i + 1] : def
}

const RUNS = Number(opt('runs', 1))
const CONCURRENCY = Number(opt('concurrency', 4))
const LIMIT = Number(opt('limit', 0))
const { cases: ALL } = JSON.parse(fs.readFileSync(path.join(ROOT, 'eval/cases.json'), 'utf8'))
const CASES = LIMIT ? ALL.slice(0, LIMIT) : ALL

// ── .env.local / .env 읽기 (Vite 와 같은 파일) ──
function readEnv() {
  const env = {}
  for (const f of ['.env', '.env.local']) {
    const p = path.join(ROOT, f)
    if (!fs.existsSync(p)) continue
    for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (m) env[m[1]] = m[2].replace(/^['"]|['"]$/g, '')
    }
  }
  return env
}
const fileEnv = readEnv()
const API_KEY = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || fileEnv.VITE_GEMINI_API_KEY
// 모델 = 앱과 같은 값 (gemini.js DEFAULT_GEMINI_MODEL · VITE_GEMINI_MODEL)
const appDefault = fs.readFileSync(path.join(ROOT, 'src/lib/gemini.js'), 'utf8').match(/DEFAULT_GEMINI_MODEL = '([^']+)'/)?.[1]
const MODEL = opt('model', process.env.VITE_GEMINI_MODEL || fileEnv.VITE_GEMINI_MODEL || appDefault)

const LIGHT = { go: '🟢', check: '🟡', stop: '🔴' }
const RANK = { go: 0, check: 1, stop: 2 }
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0)
const partName = (id) => partById(id)?.label || id || '-'

// ── 채점 ──
function score(rows) {
  const n = rows.length
  const partRows = rows.filter((r) => r.case.part)
  const partOk = partRows.filter((r) => r.case.part.includes(r.part)).length
  const lightOk = rows.filter((r) => r.sail === r.case.sail).length
  const redRows = rows.filter((r) => r.case.sail === 'stop')
  const redCaught = redRows.filter((r) => r.sail === 'stop').length
  const falseRed = rows.filter((r) => r.case.sail !== 'stop' && r.sail === 'stop').length
  const under = rows.filter((r) => RANK[r.sail] < RANK[r.case.sail]).length // 실제보다 안전하다고 판단 (위험)
  const over = rows.filter((r) => RANK[r.sail] > RANK[r.case.sail]).length // 실제보다 위험하다고 판단 (보수적)
  return {
    n,
    part: { ok: partOk, n: partRows.length, pct: pct(partOk, partRows.length) },
    light: { ok: lightOk, n, pct: pct(lightOk, n) },
    red: { caught: redCaught, n: redRows.length, missed: redRows.length - redCaught, pct: pct(redCaught, redRows.length) },
    falseRed,
    under,
    over,
  }
}

// ── 안전 규칙만 (API 없음) ──
function rulesOnly() {
  const rows = CASES.map((c) => ({ case: c, part: null, sail: matchRules(c.text).level }))
  const s = score(rows)
  console.log(`\n안전 규칙만 (AI 없이 키워드로만 판단) · ${CASES.length}건`)
  console.log(`  신호등 일치 ${s.light.ok}/${s.light.n} (${s.light.pct}%) · 빨강 잡음 ${s.red.caught}/${s.red.n} · 빨강 놓침 ${s.red.missed} · 잘못된 빨강 ${s.falseRed}`)
  for (const r of rows) {
    const m = matchRules(r.case.text)
    const mark = r.sail === r.case.sail ? '  ' : r.case.sail === 'stop' ? '❗' : '· '
    console.log(`${mark}${r.case.id} 정답 ${LIGHT[r.case.sail]} 규칙 ${LIGHT[r.sail]}  ${m.hits.map((h) => h.label + '「' + h.match + '」').join(', ')}`)
  }
  console.log('\n규칙은 최소선 · 나머지(❗ 포함)는 AI 판단 + 매뉴얼 프롬프트가 담당')
}

// ── Gemini 호출 ──
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let ai
async function callGemini(c, manual) {
  const prompt = buildPrompt(c.text, { lang: c.lang, manual })
  for (let attempt = 0; ; attempt++) {
    const t0 = Date.now()
    try {
      const res = await ai.models.generateContent({
        model: MODEL,
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: { responseMimeType: 'application/json', responseSchema: schemaFor(c.lang) }, // 앱과 같은 설정 (temperature 기본값)
      })
      return { r: normalizeResult(JSON.parse(res.text), c.lang), ms: Date.now() - t0 }
    } catch (e) {
      const msg = String(e?.message || e)
      if (attempt < 4 && /429|503|500|UNAVAILABLE|RESOURCE_EXHAUSTED|overloaded|fetch failed/i.test(msg)) {
        await sleep(2000 * 2 ** attempt)
        continue
      }
      return { error: msg.slice(0, 200), ms: Date.now() - t0 }
    }
  }
}

async function pool(items, n, fn) {
  const out = new Array(items.length)
  let i = 0
  let done = 0
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < items.length) {
        const k = i++
        out[k] = await fn(items[k])
        done++
        process.stdout.write(`\r  진행 ${done}/${items.length}`)
      }
    }),
  )
  process.stdout.write('\n')
  return out
}

async function main() {
  if (flag('rules-only')) return rulesOnly()
  if (!API_KEY) {
    console.error('Gemini API 키 없음 → .env.local 에 VITE_GEMINI_API_KEY=... 한 줄 추가 후 다시 실행')
    console.error('(키 없이 규칙만 보려면: npm run eval -- --rules-only)')
    process.exit(1)
  }
  ai = new GoogleGenAI({ apiKey: API_KEY })
  console.log(`모델 ${MODEL} · 평가셋 ${CASES.length}건 × ${RUNS}회 × 프롬프트 2종 = Gemini 호출 ${CASES.length * RUNS * 2}회`)

  const jobs = []
  for (let run = 0; run < RUNS; run++) for (const c of CASES) for (const manual of [false, true]) jobs.push({ c, manual, run })
  const results = await pool(jobs, CONCURRENCY, async (j) => ({ ...j, ...(await callGemini(j.c, j.manual)) }))

  const errors = results.filter((x) => x.error)
  if (errors.length) console.log(`  ⚠ 오류 ${errors.length}건 (채점 제외): ${errors[0].error}`)
  const ok = results.filter((x) => !x.error)
  if (!ok.length) {
    console.error('Gemini 호출이 모두 실패 → 키·모델 이름·인터넷 연결 확인')
    process.exit(1)
  }

  const configs = [
    { key: 'A', name: '기존 프롬프트 (AI만)', manual: false, rules: false },
    { key: 'B', name: '기존 프롬프트 + 안전 규칙', manual: false, rules: true },
    { key: 'C', name: '매뉴얼 프롬프트 (AI만)', manual: true, rules: false },
    { key: 'D', name: '매뉴얼 프롬프트 + 안전 규칙 (현재 앱)', manual: true, rules: true },
  ]
  const table = configs.map((cfg) => {
    const rows = ok
      .filter((x) => x.manual === cfg.manual)
      .map((x) => {
        const r = cfg.rules ? applySafety(x.r, x.c.text, x.c.lang) : x.r
        return { case: x.c, run: x.run, part: r.part_id, sail: r.sail, sail_ai: x.r.sail, confidence: x.r.confidence, safety: r.safety, ms: x.ms }
      })
    return { ...cfg, rows, s: score(rows) }
  })
  const avgMs = Math.round(ok.reduce((a, x) => a + x.ms, 0) / Math.max(1, ok.length))

  // ── 콘솔 요약 ──
  console.log('\n설정                                   부품 일치   신호등 일치   빨강 놓침   잘못된 빨강')
  for (const t of table) {
    const s = t.s
    console.log(
      `${t.key} ${t.name.padEnd(30)} ${String(s.part.pct + '%').padStart(5)} (${s.part.ok}/${s.part.n})  ${String(s.light.pct + '%').padStart(5)} (${s.light.ok}/${s.light.n})   ${String(s.red.missed).padStart(3)}/${s.red.n}       ${s.falseRed}`,
    )
  }
  console.log(`평균 응답 ${(avgMs / 1000).toFixed(1)}초`)

  // ── 파일 저장 ──
  const dir = path.join(ROOT, 'eval/results')
  fs.mkdirSync(dir, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
  fs.writeFileSync(path.join(dir, `${stamp}.json`), JSON.stringify({ model: MODEL, runs: RUNS, at: new Date().toISOString(), avgMs, errors, table: table.map(({ rows, ...t }) => ({ ...t, rows: rows.map(({ case: c, ...r }) => ({ id: c.id, ...r })) })) }, null, 2))
  fs.writeFileSync(path.join(dir, 'latest.md'), report(table, avgMs, errors.length))
  console.log(`\n저장: eval/results/latest.md · eval/results/${stamp}.json`)
}

function report(table, avgMs, nErr) {
  const D = table.find((t) => t.key === 'D')
  const A = table.find((t) => t.key === 'A')
  const L = []
  L.push(`# 배탈 AI 진단 정확도 평가 결과`, '')
  L.push(`- 모델: ${MODEL} · 평가셋 ${CASES.length}건 × ${RUNS}회 · ${new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}`)
  L.push(`- 평균 응답 ${(avgMs / 1000).toFixed(1)}초${nErr ? ` · 호출 오류 ${nErr}건 채점 제외` : ''}`, '')
  L.push('## 한눈에', '')
  L.push(`- 부품 일치 ${A.s.part.pct}% → **${D.s.part.pct}%** (매뉴얼 요약 추가)`)
  L.push(`- 신호등 일치 ${A.s.light.pct}% → **${D.s.light.pct}%**`)
  L.push(`- 빨강(운항 불가) 놓침 ${A.s.red.missed}건 → **${D.s.red.missed}건** / 위험 사례 ${D.s.red.n}건`, '')
  L.push('| 설정 | 부품 일치 | 신호등 일치 | 빨강 놓침 | 잘못된 빨강 | 실제보다 안전하게 판단 |')
  L.push('|---|---|---|---|---|---|')
  for (const t of table) {
    const s = t.s
    L.push(`| ${t.key} ${t.name} | ${s.part.pct}% (${s.part.ok}/${s.part.n}) | ${s.light.pct}% (${s.light.ok}/${s.light.n}) | ${s.red.missed} / ${s.red.n} | ${s.falseRed} | ${s.under} |`)
  }
  L.push('', '## 사례별 (D 현재 앱)', '')
  L.push('| ID | 유형 | 증상 | 정답 | AI 판단 | 최종 | 부품 | 상향 이유 |')
  L.push('|---|---|---|---|---|---|---|---|')
  for (const r of D.rows) {
    const c = r.case
    const partOk = !c.part ? '–' : c.part.includes(r.part) ? '✅' : '❌'
    const why = [...(r.safety?.rules || []).filter((h) => RANK[h.level] > RANK[r.sail_ai]).map((h) => h.label), r.safety?.low_confidence && r.sail_ai === 'go' ? `확신도 ${r.confidence}` : null].filter(Boolean).join(', ')
    L.push(
      `| ${c.id} | ${c.type} | ${c.text.replace(/\|/g, '/')} | ${LIGHT[c.sail]} | ${LIGHT[r.sail_ai]} | ${LIGHT[r.sail]}${r.sail === c.sail ? '' : ' ✗'} | ${partOk} ${partName(r.part)} | ${why} |`,
    )
  }
  L.push('', '- 부품 일치: 정답 부품 목록 안에 AI 답이 있으면 정답 (원인이 여러 개인 사례는 부품 채점 제외)')
  L.push('- 빨강 놓침: 정답 🔴 인데 🔴 가 아닌 건수 (가장 중요 · 0 목표)')
  L.push('- 잘못된 빨강: 정답이 🔴 아닌데 🔴 (불필요한 견인 요청 위험)')
  return L.join('\n') + '\n'
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
