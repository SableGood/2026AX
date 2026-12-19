import { PORTS, shopsNear } from '../lib/shops'

// 제주 지도 범위 (경도 · 위도) → SVG 좌표
const BOX = { w: 340, h: 170, lng0: 126.12, lng1: 127.0, lat0: 33.16, lat1: 33.6 }
const xy = (p) => [((p.lng - BOX.lng0) / (BOX.lng1 - BOX.lng0)) * BOX.w, ((BOX.lat1 - p.lat) / (BOX.lat1 - BOX.lat0)) * BOX.h]
// 제주도 윤곽 (단순화 · 동서로 긴 타원)
const [IX, IY] = xy({ lng: 126.55, lat: 33.375 })
const IRX = (0.43 / (BOX.lng1 - BOX.lng0)) * BOX.w
const IRY = (0.15 / (BOX.lat1 - BOX.lat0)) * BOX.h

// 거점 정비소 배치 · 탐색 (선적항 또는 내 위치 기준 거리순) · 데모: 한림정비만 실시간 연결
// geo: useGeo() (선주 화면에서 받아 정비 요청에 위치 함께 전송)
export default function ShopFinder({ port, t, geo }) {
  const me = geo?.status === 'ok' ? geo.pos : null
  const from = me ?? PORTS[port] ?? PORTS.한림항
  const list = shopsNear(from)
  const [hx, hy] = xy(from)

  return (
    <div className="o-finder">
      <div className="o-finder-h">
        <h2 className="o-h2">{t.nearShops}</h2>
        <small>{me ? t.fromMe : t.fromPort(port || '한림항')}</small>
      </div>
      <svg viewBox={`0 0 ${BOX.w} ${BOX.h}`} className="o-map" role="img" aria-label={t.nearShops}>
        <ellipse cx={IX} cy={IY} rx={IRX} ry={IRY} transform={`rotate(-9 ${IX} ${IY})`} className="land" />
        <ellipse cx={IX} cy={IY} rx={IRX * 0.12} ry={IRY * 0.3} className="peak" />
        <circle cx={hx} cy={hy} r="22" className="range" />
        {list.map((s, i) => {
          const [x, y] = xy(s)
          return (
            <g key={s.id} className={'pin l' + s.load + (s.live ? ' live' : '')}>
              <circle cx={x} cy={y} r={s.live ? 9 : 7} />
              <text x={x} y={y + 3.5}>
                {i + 1}
              </text>
            </g>
          )
        })}
        <text x={hx} y={hy - 12} className="me">
          ⛵
        </text>
      </svg>
      {geo && (
        <div className={'o-geo ' + geo.status}>
          {geo.status === 'idle' && (
            <>
              <button className="o-locate" onClick={geo.request}>
                {t.geoAsk}
              </button>
              <small>{t.geoWhy}</small>
            </>
          )}
          {geo.status === 'asking' && <small>⏳ {t.geoBusy}</small>}
          {geo.status === 'ok' && <small>📍 {t.geoOk(Math.max(1, geo.pos.acc))}</small>}
          {geo.status === 'denied' && (
            <>
              <small>⚠️ {t.geoDenied}</small>
              <button className="o-locate" onClick={geo.request}>
                {t.geoRetry}
              </button>
            </>
          )}
          {geo.status === 'error' && (
            <button className="o-locate" onClick={geo.request}>
              {t.geoErr}
            </button>
          )}
          {geo.status === 'unavailable' && <small>{t.geoNo}</small>}
        </div>
      )}
      <div className="o-shops">
        {list.map((s, i) => (
          <button key={s.id} className={s.live ? 'on' : ''} disabled={!s.live}>
            <span className="num">{i + 1}</span>
            <span className="name">
              <b>{s.name}</b>
              <small>
                {s.km}km · {s.tags.join('·')} · {s.note}
              </small>
            </span>
            <span className="tags">
              <em className={'load l' + s.load}>{t.loadLv[s.load]}</em>
              <em>{s.regular ? t.regular : t.sample}</em>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
