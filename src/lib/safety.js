// 안전 규칙 (AI + 규칙 이중 판정)
// AI 판단(sail) 위에 사람이 정한 규칙을 한 번 더 적용 → 위험 상황을 AI가 놓쳐도 신호등이 내려가지 않게
//  1) 위험 키워드 → 빨강(stop) 강제 : 화재·기관실 연기·침수·엔진 정지·시동 불가·추진 불가·오일 압력 경고
//  2) 주의 키워드 → 최소 노랑(check) : 과열·경고등·누유·배기 연기·이상 소음
//  3) AI 확신도(confidence) 0.6 미만 + 초록(go) → 노랑(check)
//  4) 하향 금지 : 최종 = max(AI 판단, 규칙 판단). 규칙은 올리기만 하고 내리지 않음
// 결과에 sail_ai(원래 AI 판단) · safety(적용 규칙) 기록 → 화면에 '안전 규칙으로 상향' 표시용
// 한국어 · 영어 · 베트남어 · 인도네시아어 (선원 입력 언어 = i18n.js LANGS)

export const CONFIDENCE_MIN = 0.6

const RANK = { go: 0, check: 1, stop: 2 }
const maxSail = (a, b) => (RANK[a] >= RANK[b] ? a : b)

// 응급조치 첫 단계 (빨강 상향 시 맨 앞에 추가)
const STEP_FIRE = {
  ko: '엔진 정지 · 소화기 준비 · 해경 122 신고',
  en: 'Stop engine · get fire extinguisher · call Coast Guard 122',
  vi: 'Tắt máy · chuẩn bị bình chữa cháy · gọi Cảnh sát biển 122',
  id: 'Matikan mesin · siapkan APAR · hubungi Coast Guard 122',
}
const STEP_FLOOD = {
  ko: '빌지 펌프 켜고 구명조끼 착용 · 해경 122 신고',
  en: 'Turn on bilge pump, wear life jacket · call Coast Guard 122',
  vi: 'Bật bơm la canh, mặc áo phao · gọi Cảnh sát biển 122',
  id: 'Nyalakan pompa bilga, pakai pelampung · hubungi Coast Guard 122',
}
const STEP_ADRIFT = {
  ko: '닻 내리기 · 해경 122 또는 예인선 연락',
  en: 'Drop anchor · call Coast Guard 122 or a tow boat',
  vi: 'Thả neo · gọi Cảnh sát biển 122 hoặc tàu kéo',
  id: 'Turunkan jangkar · hubungi Coast Guard 122 atau kapal tunda',
}
const STEP_OIL = {
  ko: '즉시 엔진 정지 · 오일 양 확인 전 재시동 금지',
  en: 'Stop engine now · do not restart before checking oil',
  vi: 'Tắt máy ngay · không nổ lại trước khi kiểm tra dầu',
  id: 'Matikan mesin segera · jangan hidupkan sebelum cek oli',
}

// 연기: 기관실 안 연기 = 화재 의심(빨강) · 배기구 색 연기 = 연소 불량(노랑)
const SMOKE = /연기|smoke|khói|\basap\b/
const SMOKE_ROOM = /기관실|엔진룸|선실|가득|자욱|꽉 ?차|engine ?room|full of|buồng máy|ruang mesin|penuh/
const SMOKE_EXHAUST = /배기|굴뚝|머플러|검은|검정|시커먼|흰|하얀|파란|푸른|청색|회색|exhaust|black|white|blue|gr[ae]y|ống xả|đen|trắng|xanh|knalpot|hitam|putih|biru/

export const RULES = [
  // ── 빨강 (stop) ──
  {
    id: 'fire',
    level: 'stop',
    label: '화재 위험',
    step: STEP_FIRE,
    re: /불이 ?(났|나|붙)|불길|불꽃|화재|스파크|타는 ?냄새|탄 ?냄새|탄내|불타|\bfire\b|flames?|sparks?|burning|cháy(?! không hết)|lửa|mùi khét|kebakaran|(?<!tidak )terbakar|\bapi\b|percikan|bau hangus/,
  },
  {
    id: 'smoke_room',
    level: 'stop',
    label: '기관실 연기',
    step: STEP_FIRE,
    test: (t) => SMOKE.test(t) && (SMOKE_ROOM.test(t) || !SMOKE_EXHAUST.test(t)),
  },
  {
    id: 'flooding',
    level: 'stop',
    label: '침수 · 기울어짐',
    step: STEP_FLOOD,
    re: /침수|물이 ?(계속 |콸콸 |많이 |막 |자꾸 |점점 )?(차오|차올|차요|차고|차있|차 있|들어와|들어오|넘쳐)|가라앉|물바다|배가 ?(갑자기 |한쪽으로 |자꾸 )*기울|listing|(boat|vessel) is (tilting|leaning)|tàu (bị )?nghiêng|kapal miring|flood|taking on water|water (is )?(coming|getting) in|water rising|sinking|ngập|nước vào|nước tràn|chìm|banjir|air masuk|tenggelam/,
  },
  {
    id: 'engine_stopped',
    level: 'stop',
    label: '엔진 정지 · 시동 불가',
    step: STEP_ADRIFT,
    re: /(시동|엔진|기관)[이가을]? ?(갑자기 |자꾸 |그냥 )?(꺼[져지졌]|멈[춰췄추]|죽[어었])|시동이? ?(안|않|못) ?(걸|켜)|시동 불가|(엔진|시동 ?모터)[이가]? ?(전혀 )?(안|못) ?돌|딸깍 ?소리만|engine (died|stopped|stalled|cut out|shut off|quit|dies|stops)|(won'?t|will not|can'?t|cannot|doesn'?t|does not) start|chết máy|tắt máy|máy tắt|không nổ|không khởi động|mesin mati|mati mesin|mogok|tidak (bisa|mau) (hidup|menyala|nyala|distarter)/,
  },
  {
    id: 'no_propulsion',
    level: 'stop',
    label: '추진 불가',
    step: STEP_ADRIFT,
    re: /배가 ?(앞으로 |전혀 |도통 )?(안|못) ?(나가|움직)|추진(이)? ?(안|불가)|프로펠러가? ?(안|헛) ?돌|(boat|vessel) (won'?t|doesn'?t|does not|can'?t) move|no propulsion|propeller (is not|isn'?t|won'?t|not) (turn|spin)|tàu không (chạy|đi)|chân vịt không quay|kapal tidak (bisa )?(jalan|bergerak|maju)|baling-baling tidak berputar/,
  },
  {
    id: 'oil_pressure',
    level: 'stop',
    label: '오일 압력 경고',
    step: STEP_OIL,
    re: /오일 ?(압력|경고)|유압 ?경고|oil (pressure|warning|light)|áp suất dầu|đèn (báo )?(nhớt|dầu)|tekanan oli|lampu oli/,
  },
  // ── 노랑 (check) ──
  {
    id: 'overheat',
    level: 'check',
    label: '과열',
    re: /과열|온도[가이]? ?(계속 |막 |자꾸 |많이 )?(경보|경고|높|올라|올랐)|뜨거워|뜨겁|overheat|temperature (alarm|high|rising|is high)|too hot|quá nhiệt|nóng máy|máy nóng|kepanasan|panas berlebih|suhu (tinggi|naik)/,
  },
  {
    id: 'warning',
    level: 'check',
    label: '경고등 · 경보',
    re: /경고등|경보|알람|warning|alarm|đèn báo|còi báo|lampu peringatan/,
  },
  {
    id: 'leak',
    level: 'check',
    label: '누유 · 누수',
    re: /누유|누수|(기름|오일|연료|물|냉각수)[이가]? ?(새|샌|줄줄)|\bleak|rò|chảy dầu|bocor/,
  },
  {
    id: 'exhaust_smoke',
    level: 'check',
    label: '배기 연기',
    test: (t) => SMOKE.test(t),
  },
  {
    id: 'noise',
    level: 'check',
    label: '이상 소음 · 진동',
    re: /이상한? ?소리|끼익|쇳소리|휘파람|딱딱|덜컹|진동이? ?심|떨려|noise|knock|squeal|rattl|vibrat|tiếng (kêu|lạ|gõ)|rung|bunyi|getar/,
  },
]

// 부정 표현: 뒤에 '없/아니/안 켜' · 앞에 'no/not/without/không có/tidak ada'
const NEG_AFTER = /^[^.,!?]{0,6}(없|아니|안 ?(켜|들어|나|울))/
const NEG_BEFORE = /(\bno|\bnot|without|không có|tidak ada|tanpa)\s+\S*\s*$/
const negated = (t, i, len) => NEG_AFTER.test(t.slice(i + len, i + len + 12)) || NEG_BEFORE.test(t.slice(Math.max(0, i - 16), i))

const norm = (s) => String(s || '').normalize('NFC').toLowerCase()

// 텍스트에 걸리는 규칙 목록 · 규칙 판단(최고 등급)
export function matchRules(text) {
  const t = norm(text)
  const hits = []
  for (const r of RULES) {
    if (r.re) {
      // 주의(check) 규칙만 부정 표현 예외 ('경고등은 없어요', 'no leaks'). 위험(stop) 규칙은 예외 없음
      const g = new RegExp(r.re.source, 'g')
      const m = [...t.matchAll(g)].find((x) => r.level === 'stop' || !negated(t, x.index, x[0].length))
      if (m) hits.push({ id: r.id, level: r.level, label: r.label, match: m[0] })
    } else if (r.test(t)) {
      const m = t.match(SMOKE)
      hits.push({ id: r.id, level: r.level, label: r.label, match: m?.[0] || '' })
    }
  }
  // 기관실 연기(빨강)가 걸리면 배기 연기(노랑)는 중복이라 제외
  const list = hits.some((h) => h.id === 'smoke_room') ? hits.filter((h) => h.id !== 'exhaust_smoke') : hits
  const level = list.reduce((acc, h) => maxSail(acc, h.level), 'go')
  return { level, hits: list }
}

const SEV_RANK = { low: 0, medium: 1, high: 2 }

// AI 결과 + 증상 텍스트 → 안전 규칙 적용 결과
// r: normalizeResult() 결과 (또는 샘플·오프라인 결과) · text: 선주가 입력한 증상 원문
export function applySafety(r, text, lang = 'ko') {
  if (!r || r.error) return r
  const ai = ['go', 'check', 'stop'].includes(r.sail) ? r.sail : 'check'
  const { level: ruleLevel, hits } = matchRules(text)
  const conf = typeof r.confidence === 'number' ? r.confidence : null
  const lowConf = conf != null && conf < CONFIDENCE_MIN
  let sail = maxSail(ai, ruleLevel)
  if (lowConf) sail = maxSail(sail, 'check')

  const out = {
    ...r,
    sail,
    sail_ai: ai,
    safety: {
      raised: sail !== ai, // 규칙 때문에 신호등이 올라갔는지
      rule_level: hits.length ? ruleLevel : null,
      rules: hits,
      low_confidence: lowConf,
      confidence: conf,
    },
  }

  // 위험도(severity)도 신호등에 맞춤 (빨강 = 높음 · 노랑 = 최소 보통)
  const minSev = sail === 'stop' ? 'high' : sail === 'check' ? 'medium' : 'low'
  if ((SEV_RANK[out.severity] ?? 0) < SEV_RANK[minSev]) out.severity = minSev

  // 규칙이 빨강으로 올린 경우: 응급조치 첫 단계를 규칙 조치로 (AI 조치가 이미 정지·122 를 말하면 그대로)
  if (sail === 'stop' && ai !== 'stop') {
    const rule = RULES.find((x) => x.level === 'stop' && hits.some((h) => h.id === x.id))
    const steps = r.emergency_steps || []
    if (rule?.step && !steps.some((s) => /정지|122/.test(s))) {
      out.emergency_steps = [rule.step.ko, ...steps].slice(0, 3)
      if (r.crew?.emergency_steps && rule.step[r.crew_lang || lang]) {
        out.crew = { ...r.crew, emergency_steps: [rule.step[r.crew_lang || lang], ...r.crew.emergency_steps].slice(0, 3) }
      }
    }
  }
  return out
}
