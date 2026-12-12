import { useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import EngineScene from './three/EngineScene'
import { PARTS, SEVERITY, SLOTS, SLOT_LABELS, SYSTEMS, partById } from './lib/parts'
import { analyzeSymptom, geminiReady, GEMINI_MODEL } from './lib/gemini'
import { supabase } from './lib/supabase'
import { useSpeech } from './hooks/useSpeech'
import { compressImage, formatBytes } from './lib/image'

// Blender 에서 내보낸 파일을 public/models/engine.glb 로 넣고 아래 값을 '/models/engine.glb' 로 바꾸세요.
// (엔진 바닥 중심을 원점으로 모델링하면 선체 안 기관실 위치에 자동으로 놓입니다.)
const GLB_URL = null

const SAMPLES = [
  '엔진 온도가 계속 올라가고 냉각수 배출구에서 물이 약하게 나와요',
  '시동은 걸리는데 출력이 떨어지고 검은 연기가 나요',
  '기관실 바닥에 물이 차오르는데 밖으로 안 빠져요',
  '시동 버튼을 누르면 딸깍 소리만 나고 엔진이 안 돌아요',
  '전진에서 후진으로 바꿀 때 덜컹거리고 힘이 안 걸려요',
  '프로펠러 축 들어가는 곳에서 물이 계속 새요',
]

export default function App() {
  const [selectedId, setSelectedId] = useState('part_water_pump')
  const [bilgeSlot, setBilgeSlot] = useState('bottom_right')
  const [view, setView] = useState('engine')
  const [symptom, setSymptom] = useState(SAMPLES[0])
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [photo, setPhoto] = useState(null) // compressImage() 결과
  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoError, setPhotoError] = useState(null)
  const fileRef = useRef(null)
  const speech = useSpeech(setSymptom)

  const selected = partById(selectedId)
  const sev = result && !result.error && result.part_id === selectedId ? SEVERITY[result.severity] : null

  function selectPart(id) {
    setSelectedId(id)
    setView('engine')
  }

  async function runAi() {
    setBusy(true)
    setResult(null)
    try {
      if (speech.listening) speech.stop()
      const json = await analyzeSymptom(symptom, photo)
      setResult(json)
      selectPart(json.part_id)
    } catch (e) {
      setResult({ error: e.message })
    } finally {
      setBusy(false)
    }
  }

  function toggleMic() {
    if (speech.listening) speech.stop()
    else speech.start(symptom)
  }

  async function onPhoto(e) {
    const file = e.target.files?.[0]
    e.target.value = '' // 같은 사진을 다시 골라도 동작하도록
    if (!file) return
    setPhotoError(null)
    setPhotoBusy(true)
    try {
      setPhoto(await compressImage(file))
    } catch (err) {
      setPhotoError(err.message)
    } finally {
      setPhotoBusy(false)
    }
  }

  const canRun = geminiReady && !busy && !photoBusy && (symptom.trim() || photo)

  return (
    <div className="app">
      <header className="topbar">
        <h1>기관실 진단</h1>
        <span className="status">
          <i className={supabase ? 'dot on' : 'dot'} /> DB
          <i className={geminiReady ? 'dot on' : 'dot'} title={GEMINI_MODEL} /> AI
        </span>
      </header>

      <main className="viewer">
        <Canvas camera={{ position: [1, 1.5, 4], fov: 45 }} dpr={[1, 2]}>
          <color attach="background" args={['#0d1520']} />
          <hemisphereLight args={['#dbe8ff', '#1b2633', 0.9]} />
          <directionalLight position={[5, 8, 5]} intensity={1.3} />
          <EngineScene
            glbUrl={GLB_URL}
            selectedId={selectedId}
            bilgeSlot={bilgeSlot}
            view={view}
            onPick={selectPart}
          />
          <OrbitControls makeDefault enablePan={false} minDistance={1.2} maxDistance={30} />
        </Canvas>

        {selected && (
          <div className="tag">
            <span className="blink" />
            <b>{selected.label}</b>
            <small>{selected.system}</small>
            {sev && (
              <em style={{ background: sev.color }}>{sev.label}</em>
            )}
          </div>
        )}
        <div className="views">
          <button className={view === 'engine' ? 'on' : ''} onClick={() => setView('engine')}>
            기관실
          </button>
          <button className={view === 'ship' ? 'on' : ''} onClick={() => setView('ship')}>
            선박 전체
          </button>
        </div>
        <p className="hint">드래그 회전 · 핀치 확대 · 부품 탭</p>
      </main>

      <section className="panel">
        <div className="card">
          <h2>증상 입력</h2>
          <div className="chips scroll">
            {SAMPLES.map((s, i) => (
              <button key={i} className={s === symptom ? 'on' : ''} onClick={() => setSymptom(s)}>
                예시 {i + 1}
              </button>
            ))}
          </div>
          <div className="inputs">
            <button
              className={speech.listening ? 'mic on' : 'mic'}
              onClick={toggleMic}
              disabled={!speech.supported}
              title={speech.supported ? '' : '이 브라우저는 음성 입력을 지원하지 않아요'}
            >
              {speech.listening ? (
                <><span className="rec" /> 듣는 중… 탭하면 멈춤</>
              ) : (
                <>🎤 말로 입력</>
              )}
            </button>
            <button onClick={() => fileRef.current?.click()} disabled={photoBusy}>
              {photoBusy ? '사진 줄이는 중…' : '📷 사진 첨부'}
            </button>
            {/* capture 속성을 빼서 폰에서 '카메라 촬영 / 앨범 선택'을 둘 다 고를 수 있게 함 */}
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={onPhoto} />
          </div>
          {!speech.supported && (
            <p className="note">이 브라우저는 음성 입력을 지원하지 않아요. Chrome 이나 Safari 로 열면 쓸 수 있어요.</p>
          )}
          {speech.error && <p className="note warn">{speech.error}</p>}
          {photoError && <p className="note warn">{photoError}</p>}

          {photo && (
            <div className="attach">
              <img src={photo.dataUrl} alt="첨부 사진" />
              <div className="attach-info">
                <b>{photo.name}</b>
                <small>
                  {formatBytes(photo.originalBytes)} → {formatBytes(photo.bytes)} · {photo.width}×{photo.height}
                </small>
              </div>
              <button className="x" onClick={() => setPhoto(null)} aria-label="사진 빼기">
                ✕
              </button>
            </div>
          )}

          <textarea
            className={speech.listening ? 'live' : ''}
            value={symptom}
            onChange={(e) => setSymptom(e.target.value)}
            rows={3}
            placeholder="증상을 말하거나 적어 주세요"
          />
          <button className="primary" onClick={runAi} disabled={!canRun}>
            {busy ? '분석 중…' : geminiReady ? 'AI로 진단하기' : 'AI 키 없음'}
          </button>
        </div>

        {result && (
          <div className="card result">
            {result.error ? (
              <p className="error">⚠️ {result.error}</p>
            ) : (
              <>
                <div className="result-head">
                  <b>{partById(result.part_id)?.label ?? result.part_id}</b>
                  {SEVERITY[result.severity] && (
                    <em style={{ background: SEVERITY[result.severity].color }}>
                      위험도 {SEVERITY[result.severity].label}
                    </em>
                  )}
                </div>
                <p>{result.summary}</p>
                <p className="action">🔧 {result.action}</p>
              </>
            )}
            <details>
              <summary>원본 JSON</summary>
              <pre>{JSON.stringify(result, null, 2)}</pre>
            </details>
          </div>
        )}

        <div className="card">
          <h2>부품 직접 선택</h2>
          {SYSTEMS.map((sys) => (
            <div key={sys} className="group">
              <span className="group-name">{sys}</span>
              <div className="chips">
                {PARTS.filter((p) => p.system === sys).map((p) => (
                  <button
                    key={p.id}
                    className={p.id === selectedId ? 'on' : ''}
                    onClick={() => selectPart(p.id)}
                    title={p.id}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="card">
          <h2>빌지 펌프 위치</h2>
          <div className="chips grid2">
            {Object.keys(SLOTS).map((s) => (
              <button key={s} className={s === bilgeSlot ? 'on' : ''} onClick={() => { setBilgeSlot(s); selectPart('part_bilge_pump') }}>
                {SLOT_LABELS[s]}
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
