import { useEffect, useMemo, useState } from 'react'
import QRCode from 'qrcode'
import { Link } from '../lib/router'
import { PARTS, partById } from '../lib/parts'
import { vesselUrl } from '../lib/vessels'
import { fetchCatalog, fetchVessel, listVessels, markInspectedDb, mergePart, saveVessel } from '../lib/fleet'
import { markInspected } from '../lib/maintenance'
import { supabase } from '../lib/supabase'
import { downloadSticker, printSticker } from '../lib/qrSticker'
import ShapeStudio from './ShapeStudio'

const canNfc = typeof window !== 'undefined' && 'NDEFReader' in window
const ORG = { komsa: 'KOMSA 검사원', shop: '정비소' }
const SKIP = ['engine_body'] // 엔진 본체 = 엔진 항목으로 입력
const NO_TURBO = /3YM|자연흡기/i // 자연흡기 엔진 → 과급기 기본 해제
const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString('ko-KR', { year: '2-digit', month: 'numeric', day: 'numeric' }) : '-')
const newCode = () => 'JJ' + String(Math.floor(100 + Math.random() * 900))

const EMPTY = {
  code: '', name: '', kind: '연안 어선', ton: '', port: '', reg_no: '', owner_name: '', owner_phone: '',
  engine_model: 'YANMAR 3YM30AE', engine_hp: '29', engine_year: '', engine_hours: '', memo: '',
  consent_history: false, consent_share: false, consent_stats: false,
}

// 선박 정보 등록 (KOMSA 검사원 · 정비소 공용) → Supabase vessels · vessel_parts
// org: 기본 입력 기관 (정비소 화면 = shop · /register = komsa)
export default function VesselRegister({ org = 'komsa', orgName = '' }) {
  const [list, setList] = useState([])
  const [catalog, setCatalog] = useState([])
  const [code, setCode] = useState(null) // 선택된 선박 (null = 새 선박)
  const [form, setForm] = useState(() => ({ ...EMPTY, code: newCode() }))
  const [parts, setParts] = useState({}) // { part_id: { on, installed_model, last_replaced, replace_months } }
  const [who, setWho] = useState({ type: org, name: orgName, by: '' })
  const [qr, setQr] = useState(null)
  const [msg, setMsg] = useState(null)
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)

  const rows = useMemo(() => {
    const base = catalog.length ? catalog : PARTS.map((p) => ({ part_id: p.id, label: p.label, system: p.system }))
    const order = PARTS.map((p) => p.id)
    return base.filter((c) => !SKIP.includes(c.part_id)).sort((a, b) => order.indexOf(a.part_id) - order.indexOf(b.part_id))
  }, [catalog])

  function defaultsFor(engine, cat = catalog) {
    const src = cat.length ? cat : PARTS.map((p) => ({ part_id: p.id }))
    return Object.fromEntries(
      src
        .filter((c) => !SKIP.includes(c.part_id))
        .map((c) => [c.part_id, { on: !(c.part_id === 'part_turbocharger' && NO_TURBO.test(engine)), installed_model: c.ref_model && !/해당 없음/.test(c.ref_model) ? c.ref_model : '', last_replaced: '', replace_months: '' }]),
    )
  }

  async function reload(select) {
    try {
      const [vs, cat] = await Promise.all([listVessels(), fetchCatalog()])
      setList(vs)
      setCatalog(cat)
      if (select !== undefined) await pick(select, cat)
      else setParts((cur) => (Object.keys(cur).length ? cur : defaultsFor(EMPTY.engine_model, cat)))
    } catch (e) {
      setErr(e.message)
    }
  }
  useEffect(() => {
    if (supabase) reload()
    else setParts(defaultsFor(EMPTY.engine_model, []))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function pick(c, cat = catalog) {
    setMsg(null)
    setErr(null)
    if (!c) {
      setCode(null)
      setForm({ ...EMPTY, code: newCode() })
      setParts(defaultsFor(EMPTY.engine_model, cat))
      setWho({ type: org, name: orgName, by: '' })
      return
    }
    try {
      const d = await fetchVessel(c)
      if (!d) return
      const v = d.vessel
      setCode(v.code)
      setForm(Object.fromEntries(Object.entries({ ...EMPTY, ...v }).map(([k, x]) => [k, x ?? ''])))
      setWho({ type: v.reg_org_type || org, name: v.reg_org_name || orgName, by: v.reg_by || '' })
      const base = Object.fromEntries(Object.entries(defaultsFor(v.engine_model, cat)).map(([k, x]) => [k, { ...x, on: false }]))
      for (const p of d.parts)
        base[p.part_id] = { on: true, installed_model: p.installed_model ?? '', last_replaced: p.last_replaced ?? '', replace_months: p.replace_months ?? '' }
      setParts(base)
    } catch (e) {
      setErr(e.message)
    }
  }

  const url = vesselUrl(form.code || '-')
  useEffect(() => {
    if (!code) return setQr(null)
    QRCode.toDataURL(vesselUrl(code), { width: 280, margin: 1, color: { dark: '#0b2530', light: '#ffffff' } }).then(setQr)
  }, [code])

  const set = (k, v) => setForm((cur) => ({ ...cur, [k]: v }))
  const setPart = (id, k, v) => setParts((cur) => ({ ...cur, [id]: { ...cur[id], [k]: v } }))
  const consentOk = form.consent_history && form.consent_share
  const codeOk = /^[A-Za-z0-9_-]{2,20}$/.test(form.code)
  const canSave = consentOk && codeOk && form.name.trim() && supabase && !busy

  async function save() {
    setBusy(true)
    setErr(null)
    setMsg(null)
    try {
      const n = (x) => (x === '' || x == null ? null : Number(x))
      const row = {
        ...form,
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        ton: n(form.ton),
        engine_hp: n(form.engine_hp),
        engine_year: n(form.engine_year),
        engine_hours: n(form.engine_hours),
        reg_org_type: who.type,
        reg_org_name: who.name || null,
        reg_by: who.by || null,
      }
      for (const k of ['kind', 'port', 'reg_no', 'owner_name', 'owner_phone', 'engine_model', 'memo']) row[k] = row[k]?.trim?.() || null
      delete row.inspected_at
      const partList = Object.entries(parts)
        .filter(([, p]) => p.on)
        .map(([part_id, p]) => ({ part_id, installed_model: p.installed_model?.trim() || null, last_replaced: p.last_replaced || null, replace_months: p.replace_months || null }))
      const saved = await saveVessel(row, partList, code)
      await reload(saved.code)
      setMsg(`✅ ${saved.name} 등록 완료 · 선주 폰 태그 터치 → 바로 열림`)
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }

  async function inspect() {
    try {
      await markInspectedDb(code)
      markInspected(code) // 이 기기 점검 주기도 초기화
      await reload(code)
      setMsg('✅ 정기점검 기록 · ' + new Date().toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }))
    } catch (e) {
      setErr(e.message)
    }
  }

  async function writeNfc() {
    try {
      const nfc = new window.NDEFReader()
      setMsg('📡 태그를 폰 뒷면에 대기…')
      await nfc.write({ records: [{ recordType: 'url', data: vesselUrl(code) }] })
      setMsg('✅ NFC 태그 기록 완료 · 기관실 입구에 부착')
    } catch (e) {
      setErr('NFC 기록 실패 · ' + e.message)
    }
  }

  const field = (k, label, ph, type = 'text', extra = {}) => (
    <label className="s-field">
      {label}
      <input type={type} value={form[k] ?? ''} onChange={(e) => set(k, e.target.value)} placeholder={ph} {...extra} />
    </label>
  )

  return (
    <div className="s-reg r-reg">
      <section className="s-form">
        <div className="between">
          <h2>
            선박 정보 등록 <small>KOMSA 검사 · 정비소 방문 시 선주와 함께 입력</small>
          </h2>
          <select value={code ?? ''} onChange={(e) => pick(e.target.value || null)} aria-label="선박 선택">
            <option value="">＋ 새 선박</option>
            {list.map((x) => (
              <option key={x.code} value={x.code}>
                {x.name} ({x.code})
              </option>
            ))}
          </select>
        </div>

        <small className="lab">입력 기관</small>
        <div className="r-org">
          <div className="r-seg" role="radiogroup" aria-label="입력 기관">
            {Object.entries(ORG).map(([k, label]) => (
              <button key={k} role="radio" aria-checked={who.type === k} className={who.type === k ? 'on' : ''} onClick={() => setWho((c) => ({ ...c, type: k }))}>
                {label}
              </button>
            ))}
          </div>
          <input value={who.name} onChange={(e) => setWho((c) => ({ ...c, name: e.target.value }))} placeholder={who.type === 'komsa' ? '예: KOMSA 제주지사' : '예: 한림정비'} aria-label="기관명" />
          <input value={who.by} onChange={(e) => setWho((c) => ({ ...c, by: e.target.value }))} placeholder="담당자" aria-label="담당자" />
        </div>

        <small className="lab">선박</small>
        <div className="s-4">
          {field('code', '선박 코드 (NFC 주소)', '예: HL001', 'text', { readOnly: Boolean(code), style: { textTransform: 'uppercase' } })}
          {field('name', '선박명 *', '예: 한림호')}
          {field('kind', '선종', '연안 어선 · 낚시 어선 · 레저')}
          {field('reg_no', '선박 번호', '예: 제주 1234')}
          {field('ton', '톤수 (t)', '예: 4.9', 'number', { step: '0.1', min: 0 })}
          {field('port', '선적항', '예: 한림항')}
          {field('owner_name', '선주', '예: 김OO')}
          {field('owner_phone', '선주 연락처', '010-0000-0000', 'tel')}
        </div>

        <small className="lab">엔진</small>
        <div className="s-4">
          {field('engine_model', '제조사 · 모델', '예: YANMAR 3YM30AE')}
          {field('engine_hp', '마력', '예: 29', 'number', { min: 0 })}
          {field('engine_year', '설치 연도', '예: 2019', 'number', { min: 1950, max: 2100 })}
          {field('engine_hours', '누적 운항시간', '예: 2140', 'number', { min: 0 })}
        </div>

        <div className="between">
          <small className="lab">장착 부품 · 규격 · 교체 주기</small>
          <small className="r-src">기준 정보 = 팀 조사 (Notion) · <em>초안</em> = 검수 필요</small>
        </div>
        <div className="r-table" role="table">
          <div className="r-tr head" role="row">
            <span>장착</span>
            <span>부품</span>
            <span>장착 규격 · 품번</span>
            <span>마지막 교체</span>
            <span>교체 주기</span>
            <span>다음 교체</span>
          </div>
          {rows.map((c) => {
            const p = parts[c.part_id] ?? { on: false }
            const m = mergePart({ part_id: c.part_id, last_replaced: p.last_replaced || null, replace_months: p.replace_months ? Number(p.replace_months) : null }, catalog)
            return (
              <div key={c.part_id} className={'r-tr' + (p.on ? '' : ' off')} role="row">
                <span>
                  <input type="checkbox" checked={Boolean(p.on)} onChange={(e) => setPart(c.part_id, 'on', e.target.checked)} aria-label={(c.label ?? '') + ' 장착'} />
                </span>
                <span className="nm">
                  <b>{c.label ?? partById(c.part_id)?.label}</b>
                  <small>
                    {c.system}
                    {c.spec && c.spec !== '-' ? ' · ' + c.spec : ''}
                  </small>
                </span>
                <span>
                  <input value={p.installed_model ?? ''} onChange={(e) => setPart(c.part_id, 'installed_model', e.target.value)} placeholder={c.ref_model ?? '품번'} disabled={!p.on} />
                </span>
                <span>
                  <input type="date" value={p.last_replaced ?? ''} onChange={(e) => setPart(c.part_id, 'last_replaced', e.target.value)} disabled={!p.on} />
                </span>
                <span className="cy">
                  {c.replace_cycle ?? '-'}
                  {c.part_id && catalog.length > 0 && !c.verified && c.replace_cycle !== '-' && <em className="draft">초안</em>}
                </span>
                <span className={'dd ' + m.level}>{p.on && m.next ? (m.dday < 0 ? `${-m.dday}일 지남` : `D-${m.dday}`) : '-'}</span>
              </div>
            )
          })}
        </div>

        <ShapeStudio code={(code || form.code || '').toUpperCase()} rows={rows} parts={parts} />

        <label className="s-field">
          정비 · 검사 메모
          <input value={form.memo ?? ''} onChange={(e) => set('memo', e.target.value)} placeholder="예: 12/10 해수 스트레이너 청소 · 9/20 엔진오일 교체" />
        </label>
      </section>

      <aside className="s-side2">
        <section className="s-nfc">
          {qr ? <img src={qr} alt={`${form.name} QR`} /> : <div className="r-qr-empty">등록 후 QR</div>}
          <div>
            <small>NFC 태그 · QR · 선주 링크</small>
            <b>
              {form.name || '새 선박'} · {form.code || '-'}
            </b>
            {code ? <Link to={'/v/' + code}>{url.replace(/^https?:\/\//, '')}</Link> : <span>등록하면 주소 생성</span>}
            <div className="btns">
              <button onClick={writeNfc} disabled={!canNfc || !code} title={canNfc ? '' : 'Android Chrome 에서 가능'}>
                📡 NFC 쓰기
              </button>
              <button disabled={!code} onClick={() => navigator.clipboard?.writeText(vesselUrl(code)).then(() => setMsg('🔗 링크 복사됨 · 문자 · 카톡으로 선주에게'))}>
                🔗 링크
              </button>
            </div>
            <div className="btns">
              <button disabled={!code} onClick={() => downloadSticker({ name: form.name, code, url: vesselUrl(code) }).then(() => setMsg('⬇️ QR 스티커 저장 · vetal-qr-' + code + '.png'))}>
                ⬇️ QR 저장
              </button>
              <button disabled={!code} onClick={() => printSticker({ name: form.name, code, url: vesselUrl(code) }).then((ok) => !ok && setErr('팝업 차단 · 주소창에서 팝업 허용 후 다시'))}>
                🖨 QR 인쇄
              </button>
            </div>
          </div>
        </section>
        <section className="s-card">
          <h3>선주 동의</h3>
          {[
            ['consent_history', '선박 · 정비 이력 저장 및 활용', true],
            ['consent_share', '진단 요청 시 정비소 전달', true],
            ['consent_stats', '익명 통계 · 제휴 분석 활용', false],
          ].map(([k, label, req]) => (
            <label key={k} className="s-row">
              <input type="checkbox" checked={Boolean(form[k])} onChange={(e) => set(k, e.target.checked)} />
              <span>
                {label} <em className={req ? 'req' : ''}>{req ? '필수' : '선택'}</em>
              </span>
            </label>
          ))}
        </section>
        {code && (
          <section className="s-card">
            <h3>정기점검</h3>
            <small>최근 기록 · {fmtDate(list.find((x) => x.code === code)?.inspected_at)}</small>
            <button className="s-ghost" onClick={inspect}>
              ✅ 정기점검 완료 기록
            </button>
          </section>
        )}
        {msg && <p className="s-ok">{msg}</p>}
        {err && <p className="s-warn">{err}</p>}
        {!supabase && <p className="s-warn">DB 미연결 · VITE_SUPABASE_URL / KEY 확인</p>}
        <button className="s-cta" onClick={save} disabled={!canSave}>
          {busy ? '저장 중…' : !consentOk ? '필수 동의 후 등록' : !codeOk ? '선박 코드 확인 (영문 · 숫자)' : !form.name.trim() ? '선박명 입력' : code ? '수정 저장' : '등록 완료'}
        </button>
        <small className="s-mini">저장 위치 · Supabase (vessels · vessel_parts) · 선주 화면 · 정비소 접수함에 바로 반영</small>
      </aside>
    </div>
  )
}
