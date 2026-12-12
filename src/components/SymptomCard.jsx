import { SAMPLES } from '../lib/samples'
import { formatBytes } from '../lib/image'
import { MOCK_MODE } from '../hooks/useDiagnosis'

// 증상 입력 카드. friendly=true(선주): 일상어 예시 라벨 · 큰 글씨
export default function SymptomCard({ d, friendly }) {
  const { speech } = d
  return (
    <div className="card">
      <h2>{friendly ? '어디가 이상한가요?' : '증상 입력'}</h2>
      <div className={friendly ? 'chips samples' : 'chips scroll'}>
        {SAMPLES.map((s, i) => (
          <button key={i} className={s.text === d.symptom ? 'on' : ''} onClick={() => d.setSymptom(s.text)}>
            {friendly ? s.label : `예시 ${i + 1}`}
          </button>
        ))}
      </div>
      <div className="inputs">
        <button
          className={speech.listening ? 'mic on' : 'mic'}
          onClick={d.toggleMic}
          disabled={!speech.supported}
          title={speech.supported ? '' : '이 브라우저는 음성 입력 미지원'}
        >
          {speech.listening ? (
            <>
              <span className="rec" /> 듣는 중 · 탭하면 멈춤
            </>
          ) : (
            <>🎤 말로 입력</>
          )}
        </button>
        <button onClick={() => d.fileRef.current?.click()} disabled={d.photoBusy}>
          {d.photoBusy ? '사진 줄이는 중…' : '📷 사진 첨부'}
        </button>
        {/* capture 속성 없음: 폰에서 '카메라 촬영 / 앨범 선택' 둘 다 가능 */}
        <input ref={d.fileRef} type="file" accept="image/*" hidden onChange={d.onPhoto} />
      </div>
      {!speech.supported && <p className="note">음성 입력 미지원 브라우저 · Chrome / Safari 로 열기</p>}
      {speech.error && <p className="note warn">{speech.error}</p>}
      {d.photoError && <p className="note warn">{d.photoError}</p>}

      {d.photo && (
        <div className="attach">
          <img src={d.photo.dataUrl} alt="첨부 사진" />
          <div className="attach-info">
            <b>{friendly ? '사진 1장 첨부됨' : d.photo.name}</b>
            {!friendly && (
              <small>
                {formatBytes(d.photo.originalBytes)} → {formatBytes(d.photo.bytes)} · {d.photo.width}×{d.photo.height}
              </small>
            )}
          </div>
          <button className="x" onClick={() => d.setPhoto(null)} aria-label="사진 빼기">
            ✕
          </button>
        </div>
      )}

      <textarea
        className={speech.listening ? 'live' : ''}
        value={d.symptom}
        onChange={(e) => d.setSymptom(e.target.value)}
        rows={3}
        placeholder="증상 말하기 또는 입력"
      />
      <button className="primary" onClick={d.run} disabled={!d.canRun}>
        {d.busy ? '분석 중…' : friendly ? '진단하기' : 'AI로 진단하기'}
      </button>
      {MOCK_MODE && <p className="note">샘플 결과 모드 (AI 키 없음 또는 ?mock=1)</p>}
    </div>
  )
}
