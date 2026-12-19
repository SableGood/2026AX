import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import Viewer from '../components/Viewer'
import TopNav from '../components/TopNav'
import { PARTS, partById, SEVERITY } from '../lib/parts'
import { confirmRepair, listRequests, sendQuote, setStatus, stageOf, subscribeRequests } from '../lib/requests'
import { defaultSlots, LIVE_SHOP, PARTNER, slotLabel } from '../lib/shops'
import { VESSELS, vesselUrl } from '../lib/vessels'
import { loadVesselInfo, saveVesselInfo } from '../lib/vesselInfo'
import { supabase } from '../lib/supabase'

const fmt = (t) => new Date(t).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
const ago = (t) => {
  const m = Math.round((Date.now() - new Date(t).getTime()) / 60000)
  return m < 1 ? '방금' : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.round(m / 60)}시간 전` : fmt(t)
}
const won = (n) => (Number(n) > 0 ? '₩ ' + Number(n).toLocaleString('ko-KR') : '₩ -')
const num = (s) => Number(String(s).replace(/[^\d]/g, '')) || 0
const slotText = (iso) => {
  const s = slotLabel(iso)
  return `${s.day} ${s.time}`
}
const canNfc = typeof window !== 'undefined' && 'NDEFReader' in window

const STAGE_LABEL = ['새 요청', '접수', '견적 보냄', '예약 확정', '수리 완료']
const STAGE_COLOR = ['#E00000', '#E0A526', '#0E7F92', '#0E7F92', '#1FA85A']
const SAIL_TXT = { go: '운항 지장 없음', check: '운항 주의', stop: '운항 불가' }

// 정비소 PC (/shop)
//  접수함     실시간 요청 목록 · 3D 위치 · 선주 증상 원문 · AI 추정 · 견적 · 예약 시간 제안 · 부품 선발주
//  완료 입력  정비사 확정 원인 · 작업 내역 · AI 진단 비교 · 정산 (확정 건 수수료)
//  선박 등록  정비 방문 시 선박 · 엔진 정보 · NFC 태그 연결 · 선주 동의
export default function ShopView() {
  const [tab, setTab] = useState('inbox')
  const [rows, setRows] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [view, setView] = useState('engine')
  const [error, setError] = useState(null)
  const [flash, setFlash] = useState(null) // 방금 들어온 의뢰 id

  useEffect(() => {
    let alive = true
    listRequests()
      .then((data) => {
        if (!alive) return
        setRows(data)
        setActiveId((cur) => cur ?? data[0]?.id ?? null)
      })
      .catch((e) => setError(e.message))
    const off = subscribeRequests((p) => {
      if (p.eventType === 'INSERT') {
        setRows((cur) => [p.new, ...cur.filter((r) => r.id !== p.new.id)])
        setActiveId(p.new.id) // 새 의뢰 자동 선택 → 3D 강조
        setFlash(p.new.id)
        setView('engine')
        setTab('inbox')
      } else if (p.eventType === 'UPDATE') {
        setRows((cur) => cur.map((r) => (r.id === p.new.id ? { ...r, ...p.new } : r)))
      }
    })
    return () => {
      alive = false
      off()
    }
  }, [])

  useEffect(() => {
    if (!flash) return
    const t = setTimeout(() => setFlash(null), 6000)
    return () => clearTimeout(t)
  }, [flash])

  const active = rows.find((r) => r.id === activeId)
  const sev = active ? SEVERITY[active.severity] : null
  const waiting = rows.filter((r) => stageOf(r) <= 1).length

  function merge(row) {
    setRows((cur) => cur.map((r) => (r.id === row.id ? { ...r, ...row } : r)))
  }

  return (
    <div className="vt shop2">
      <TopNav title={LIVE_SHOP.name} />
      <nav className="s-tabs">
        <button className={tab === 'inbox' ? 'on' : ''} onClick={() => setTab('inbox')}>
          접수함 {waiting > 0 && <i>{waiting}</i>}
        </button>
        <button className={tab === 'done' ? 'on' : ''} onClick={() => setTab('done')}>
          완료 입력 · 정산
        </button>
        <button className={tab === 'register' ? 'on' : ''} onClick={() => setTab('register')}>
          선박 등록
        </button>
      </nav>
      {!supabase && <p className="s-warn">DB 미연결 · VITE_SUPABASE_URL / KEY 확인</p>}
      {error && <p className="s-warn">{error}</p>}
      {flash && <div className="s-toast">🔔 새 요청 도착</div>}

      {tab === 'register' ? (
        <Register />
      ) : (
        <div className="s-grid">
          <aside className="s-list">
            <div className="s-list-head">
              <b>{tab === 'inbox' ? '요청' : '예약 · 완료'}</b>
              <small>최신순 · 실시간</small>
            </div>
            {rows.length === 0 && <p className="s-empty">아직 요청 없음 · 선주 화면에서 '정비소 견적'</p>}
            {rows
              .filter((r) => (tab === 'inbox' ? true : stageOf(r) >= 1))
              .map((r) => {
                const s = stageOf(r)
                const stop = r.sail === 'stop'
                return (
                  <button
                    key={r.id}
                    className={'s-item' + (r.id === activeId ? ' on' : '') + (r.id === flash ? ' flash' : '') + (stop ? ' stop' : '')}
                    onClick={() => setActiveId(r.id)}
                  >
                    <span className="top">
                      <b>{r.vessel_name}</b>
                      <em style={{ color: STAGE_COLOR[s] }}>{STAGE_LABEL[s]}</em>
                    </span>
                    <span>{partById(r.part_id)?.label ?? r.part_id}</span>
                    <small>
                      {r.booking?.slot ? '예약 ' + slotText(r.booking.slot) + ' · ' : ''}
                      {ago(r.created_at)}
                    </small>
                  </button>
                )
              })}
            <p className="s-sum">
              예약 {rows.filter((r) => stageOf(r) === 3).length} · 완료 {rows.filter((r) => r.status === 'done').length}
            </p>
          </aside>

          {active ? (
            tab === 'inbox' ? (
              <>
                <section className="s-center">
                  <Viewer selectedId={active.part_id} view={view} setView={setView} onPick={() => {}} sev={sev} hint={false} light />
                  <div className="s-cards">
                    <div className="s-card">
                      <small className="lab">선주 증상 · 원문</small>
                      <p className="quote">“{active.symptom || '(없음)'}”</p>
                      {active.photo_thumb && <img className="s-thumb" src={active.photo_thumb} alt="선주 첨부 사진" />}
                      {active.visual_finding && active.visual_finding !== '사진 없음' && <small>📷 {active.visual_finding}</small>}
                    </div>
                    <div className="s-card">
                      <div className="between">
                        <small className="lab">AI 추정 · 확정 아님</small>
                        {sev && <em style={{ background: sev.color }}>위험도 {sev.label}</em>}
                      </div>
                      <b className="big">{partById(active.part_id)?.label ?? active.part_id}</b>
                      {active.sail && <small className={'s-sail ' + active.sail}>{SAIL_TXT[active.sail]}</small>}
                      <p>{active.summary}</p>
                      <small>선주 조치: {(active.emergency_steps ?? []).join(' · ')}</small>
                      <small>정비 조치: {active.action}</small>
                    </div>
                  </div>
                </section>
                <QuotePanel key={active.id} row={active} onSaved={merge} onError={setError} />
              </>
            ) : (
              <CompletePanel key={active.id} row={active} rows={rows} onSaved={merge} onError={setError} />
            )
          ) : (
            <section className="s-center s-empty">요청을 선택하세요</section>
          )}
        </div>
      )}
    </div>
  )
}

// 견적 · 예약 시간 제안 · 부품 선발주 (선주 화면으로 실시간 전달)
function QuotePanel({ row, onSaved, onError }) {
  const parts = row.required_parts ?? []
  const [preorder, setPreorder] = useState(parts.slice(0, 1))
  const [items, setItems] = useState(() => row.quote?.items ?? [...parts.slice(0, 2).map((p) => ({ name: p, price: '' })), { name: '공임', price: '' }])
  const [slots, setSlots] = useState(() => row.quote?.slots ?? defaultSlots())
  const [note, setNote] = useState(row.quote?.note ?? row.action ?? '')
  const [busy, setBusy] = useState(false)
  const total = items.reduce((s, it) => s + num(it.price), 0)
  const stage = stageOf(row)

  async function accept() {
    try {
      await setStatus(row.id, 'accepted')
      onSaved({ id: row.id, status: 'accepted' })
    } catch (e) {
      onError(e.message)
    }
  }

  async function send() {
    setBusy(true)
    onError(null)
    try {
      const quote = { note, items: items.filter((i) => i.name).map((i) => ({ name: i.name, price: num(i.price) })), total, slots, preorder, at: new Date().toISOString() }
      onSaved(await sendQuote(row.id, quote))
    } catch (e) {
      onError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const setItem = (i, k, v) => setItems((cur) => cur.map((it, j) => (j === i ? { ...it, [k]: v } : it)))

  return (
    <aside className="s-side">
      <h2>견적 · 예약 제안</h2>
      {stage === 0 && (
        <button className="s-ghost" onClick={accept}>
          접수 표시 (선주에게 '정비소 확인 중')
        </button>
      )}
      {stage >= 3 && <p className="s-ok">✅ 선주 예약 확정 · {slotText(row.booking.slot)}</p>}
      {parts.length > 0 && (
        <div>
          <small className="lab">부품 선발주</small>
          {parts.map((p) => (
            <label key={p} className="s-row">
              <input
                type="checkbox"
                checked={preorder.includes(p)}
                onChange={(e) => setPreorder((cur) => (e.target.checked ? [...cur, p] : cur.filter((x) => x !== p)))}
              />
              <span>{p}</span>
            </label>
          ))}
          <p className="s-partner">
            <span className="ad-tag">제휴</span> {PARTNER.name} · {PARTNER.eta}
          </p>
        </div>
      )}
      <div>
        <small className="lab">견적 항목</small>
        {items.map((it, i) => (
          <div key={i} className="s-item-row">
            <input value={it.name} onChange={(e) => setItem(i, 'name', e.target.value)} aria-label="항목" />
            <input value={it.price} onChange={(e) => setItem(i, 'price', e.target.value)} inputMode="numeric" placeholder="금액" aria-label="금액" />
          </div>
        ))}
        <button className="s-link" onClick={() => setItems((cur) => [...cur, { name: '', price: '' }])}>
          + 항목 추가
        </button>
        <p className="s-total">
          예상 합계 <b>{won(total)}</b>
        </p>
      </div>
      <div>
        <small className="lab">가능 시간 (눌러서 빼기)</small>
        <div className="s-slots">
          {slots.map((s) => (
            <button key={s} className="on" onClick={() => setSlots((cur) => cur.filter((x) => x !== s))}>
              {slotText(s)} ✕
            </button>
          ))}
          <input
            type="datetime-local"
            aria-label="시간 추가"
            onChange={(e) => e.target.value && setSlots((cur) => [...new Set([...cur, new Date(e.target.value).toISOString()])].sort())}
          />
        </div>
      </div>
      <label className="s-field">
        선주에게 한마디
        <input value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <button className="s-cta" onClick={send} disabled={busy || !slots.length || !supabase}>
        {busy ? '보내는 중…' : row.quote ? '견적 다시 보내기' : '견적 · 시간 보내기'}
      </button>
      <small className="s-mini">예약 확정 시 알림 · 노쇼 시 기록</small>
    </aside>
  )
}

// 정비사 확정 입력 + AI 진단 비교 + 정산 · 이번 달 통계 (실제 확정 건 기준)
function CompletePanel({ row, rows, onSaved, onError }) {
  const c = row.confirm
  const [pid, setPid] = useState(c?.part_id ?? row.part_id)
  const [detail, setDetail] = useState(c?.detail ?? '')
  const [items, setItems] = useState(() => c?.items ?? row.quote?.items ?? [{ name: '공임', price: 0 }])
  const [alertOn, setAlertOn] = useState(true)
  const [busy, setBusy] = useState(false)
  const total = items.reduce((s, it) => s + num(it.price), 0)
  const match = pid === row.part_id
  const done = rows.filter((r) => r.status === 'done' && r.confirm)
  const monthDone = done.filter((r) => new Date(r.updated_at).getMonth() === new Date().getMonth())
  const rate = monthDone.length ? Math.round((monthDone.filter((r) => r.confirm.match).length / monthDone.length) * 100) : null

  async function save() {
    setBusy(true)
    onError(null)
    try {
      const confirm = {
        part_id: pid,
        detail: detail || partById(pid)?.label,
        items: items.map((i) => ({ name: i.name, price: num(i.price) })),
        total,
        next_alert: alertOn ? '주기 알림 다시 시작' : null,
        match,
        ai_part_id: row.part_id,
        at: new Date().toISOString(),
      }
      onSaved(await confirmRepair(row.id, confirm))
    } catch (e) {
      onError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const setItem = (i, k, v) => setItems((cur) => cur.map((it, j) => (j === i ? { ...it, [k]: v } : it)))

  return (
    <div className="s-done">
      <section className="s-form">
        <div className="between">
          <h2>
            정비 완료 입력 <small>{row.vessel_name}</small>
          </h2>
          {row.booking?.slot && <em className="s-pill">예약 {slotText(row.booking.slot)}</em>}
        </div>
        <small className="lab">정비사 확정 원인 부위</small>
        <div className="s-parts">
          {PARTS.map((p) => (
            <button key={p.id} className={p.id === pid ? 'on' : ''} onClick={() => setPid(p.id)}>
              {p.label}
            </button>
          ))}
        </div>
        <label className="s-field">
          원인 상세
          <input value={detail} onChange={(e) => setDetail(e.target.value)} placeholder="예: 임펠러 날개 파손 · 냉각수 순환 저하" />
        </label>
        <small className="lab">교체 · 작업 내역</small>
        {items.map((it, i) => (
          <div key={i} className="s-item-row">
            <input value={it.name} onChange={(e) => setItem(i, 'name', e.target.value)} aria-label="항목" />
            <input value={it.price} onChange={(e) => setItem(i, 'price', e.target.value)} inputMode="numeric" aria-label="금액" />
          </div>
        ))}
        <button className="s-link" onClick={() => setItems((cur) => [...cur, { name: '', price: '' }])}>
          + 항목 추가
        </button>
        <p className="s-total">
          최종 결제 <b>{won(total)}</b>
        </p>
        <label className="s-row">
          <input type="checkbox" checked={alertOn} onChange={(e) => setAlertOn(e.target.checked)} />
          <span>다음 교체 알림 다시 시작 (선주 화면 점검 일정)</span>
        </label>
        <button className="s-cta" onClick={save} disabled={busy || !supabase}>
          {busy ? '저장 중…' : row.status === 'done' ? '완료 내용 고쳐서 다시 보내기' : '완료 확정 · 선주에게 보내기'}
        </button>
      </section>

      <aside className="s-side2">
        <section className="s-card">
          <div className="between">
            <h3>AI 진단 비교</h3>
            <em className={match ? 's-match' : 's-diff'}>{match ? '일치' : '불일치 · 검토'}</em>
          </div>
          <div className="s-vs">
            <div>
              <small>AI 추정</small>
              <b>{partById(row.part_id)?.label ?? row.part_id}</b>
              <small>{SAIL_TXT[row.sail] ?? ''}</small>
            </div>
            <div className="me">
              <small>정비사 확정</small>
              <b>{partById(pid)?.label}</b>
              <small>현장 확인</small>
            </div>
          </div>
          <small>확정 결과 → 선박 이력 · AI 판단 기준 갱신</small>
        </section>
        <section className="s-card">
          <h3>정산</h3>
          <div className="s-kv">
            <span>거래 성사</span>
            <b>{row.status === 'done' ? '확정' : '완료 입력 후'}</b>
          </div>
          <div className="s-kv">
            <span>결제 금액</span>
            <b>{won(total)}</b>
          </div>
          <div className="s-kv">
            <span>중개 수수료</span>
            <b>[수수료율 협의 전]</b>
          </div>
          <small className="s-mini">기존 고객 재방문 · 무료 또는 저율 검토 / 신규 유입 · 수수료</small>
        </section>
        <section className="s-stats">
          <div>
            <small>이번 달 확정</small>
            <b>{monthDone.length}건</b>
          </div>
          <div>
            <small>AI 일치</small>
            <b>{rate == null ? '-' : rate + '%'}</b>
          </div>
          <div>
            <small>전체 완료</small>
            <b>{done.length}건</b>
          </div>
        </section>
      </aside>
    </div>
  )
}

// 선박 등록 (정비소 방문 시) · 기기 저장 + 선주 주소 · QR · NFC 태그
const REG_PARTS = ['part_water_pump', 'part_sea_strainer', 'part_heat_exchanger', 'part_fuel_filter', 'part_oil_filter', 'part_alternator_belt', 'part_starter_motor', 'part_bilge_pump', 'part_exhaust_elbow', 'part_battery']

function Register() {
  const [code, setCode] = useState(VESSELS[0].code)
  const v = VESSELS.find((x) => x.code === code)
  const [info, setInfo] = useState(() => loadVesselInfo(code))
  const [qr, setQr] = useState(null)
  const [msg, setMsg] = useState(null)
  const url = vesselUrl(code)

  useEffect(() => {
    QRCode.toDataURL(url, { width: 280, margin: 1, color: { dark: '#0b2530', light: '#ffffff' } }).then(setQr)
  }, [url])

  function pick(c) {
    setCode(c)
    setInfo(loadVesselInfo(c))
  }
  const set = (k, val) => setInfo((cur) => ({ ...cur, [k]: val }))
  const consentOk = info.consent_history && info.consent_share

  function save() {
    saveVesselInfo(code, { ...info, registered_at: new Date().toISOString() })
    setMsg('✅ 등록 완료 · 선주 폰으로 태그 터치하면 바로 열림')
  }

  async function writeNfc() {
    try {
      const nfc = new window.NDEFReader()
      setMsg('📡 태그를 폰 뒷면에 대기…')
      await nfc.write({ records: [{ recordType: 'url', data: url }] })
      setMsg('✅ NFC 태그 기록 완료 · 기관실 입구에 부착')
    } catch (e) {
      setMsg('NFC 기록 실패 · ' + e.message)
    }
  }

  const field = (k, label, ph) => (
    <label className="s-field">
      {label}
      <input value={info[k] ?? ''} onChange={(e) => set(k, e.target.value)} placeholder={ph} />
    </label>
  )

  return (
    <div className="s-reg">
      <section className="s-form">
        <div className="between">
          <h2>
            선박 등록 <small>정비 방문 시 · 선주와 함께 입력</small>
          </h2>
          <select value={code} onChange={(e) => pick(e.target.value)} aria-label="선박">
            {VESSELS.map((x) => (
              <option key={x.code} value={x.code}>
                {x.name} ({x.code})
              </option>
            ))}
          </select>
        </div>
        <small className="lab">선박 · 선주</small>
        <div className="s-4">
          <label className="s-field">
            선박명
            <input value={v.name} readOnly />
          </label>
          <label className="s-field">
            선적항
            <input value={v.port} readOnly />
          </label>
          <label className="s-field">
            톤수
            <input value={v.ton + 't'} readOnly />
          </label>
          {field('phone', '선주 연락처', '010-0000-0000')}
        </div>
        <small className="lab">엔진</small>
        <div className="s-4">
          {field('engine', '제조사 · 모델', '예: 얀마 4JH')}
          {field('hp', '마력', '예: 54')}
          {field('year', '설치 연도', '예: 2019')}
          {field('hours', '누적 운항시간', '예: 2140')}
        </div>
        <small className="lab">주요 부품 · 3D 모델 연결</small>
        <div className="s-parts">
          {REG_PARTS.map((id) => {
            const on = (info.parts ?? REG_PARTS).includes(id)
            return (
              <button
                key={id}
                className={on ? 'on' : ''}
                onClick={() => set('parts', on ? (info.parts ?? REG_PARTS).filter((x) => x !== id) : [...(info.parts ?? REG_PARTS), id])}
              >
                {partById(id)?.label}
              </button>
            )
          })}
        </div>
        <label className="s-field">
          최근 정비 · 교체 이력
          <input value={info.memo ?? ''} onChange={(e) => set('memo', e.target.value)} placeholder="예: 12/10 해수 스트레이너 청소 · 9/20 엔진오일 교체" />
        </label>
      </section>

      <aside className="s-side2">
        <section className="s-nfc">
          {qr && <img src={qr} alt={`${v.name} QR`} />}
          <div>
            <small>NFC 태그 · QR 연결</small>
            <b>{v.name} · {code}</b>
            <span>{url.replace(/^https?:\/\//, '')}</span>
            <div className="btns">
              <button onClick={writeNfc} disabled={!canNfc} title={canNfc ? '' : 'Android Chrome 에서 가능'}>
                📡 NFC 쓰기
              </button>
              <button onClick={() => navigator.clipboard?.writeText(url).then(() => setMsg('🔗 링크 복사됨'))}>🔗 링크</button>
            </div>
          </div>
        </section>
        <section className="s-card">
          <h3>선주 동의</h3>
          <label className="s-row">
            <input type="checkbox" checked={Boolean(info.consent_history)} onChange={(e) => set('consent_history', e.target.checked)} />
            <span>
              선박 · 정비 이력 저장 및 활용 <em className="req">필수</em>
            </span>
          </label>
          <label className="s-row">
            <input type="checkbox" checked={Boolean(info.consent_share)} onChange={(e) => set('consent_share', e.target.checked)} />
            <span>
              진단 요청 시 정비소 전달 <em className="req">필수</em>
            </span>
          </label>
          <label className="s-row">
            <input type="checkbox" checked={Boolean(info.consent_stats)} onChange={(e) => set('consent_stats', e.target.checked)} />
            <span>
              익명 통계 · 제휴 분석 활용 <em>선택</em>
            </span>
          </label>
        </section>
        <section className="s-tip">
          <b>선주 폰 안내</b>
          태그 터치 → 바로 열림 · 앱 설치 · 가입 없음
          <br />홈 화면 추가 시 바다에서도 사용
        </section>
        {msg && <p className="s-ok">{msg}</p>}
        <button className="s-cta" onClick={save} disabled={!consentOk}>
          {consentOk ? '등록 완료' : '필수 동의 후 등록'}
        </button>
        <small className="s-mini">데모: 등록 정보는 이 PC에만 저장</small>
      </aside>
    </div>
  )
}
