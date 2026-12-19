// 시안(12/19) 라인 아이콘 · 이모지 대신 사용
const S = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
}

export const IcNfc = (p) => (
  <svg viewBox="0 0 48 48" {...p}>
    <path d="M12 16a17 17 0 0 1 24 0M17 21a10 10 0 0 1 14 0" {...S} stroke="#43C6DB" strokeWidth="3.4" />
    <circle cx="24" cy="27" r="4.5" fill="#0B2530" />
    <path d="M24 31v9M17 41h14" {...S} stroke="#0B2530" strokeWidth="3.4" />
  </svg>
)
export const IcLight = (p) => (
  <svg viewBox="0 0 48 48" {...p}>
    <rect x="15" y="4" width="18" height="40" rx="7" fill="#0B2530" />
    <circle cx="24" cy="14" r="4.2" fill="#FF4A3D" />
    <circle cx="24" cy="24" r="4.2" fill="#FFC21A" />
    <circle cx="24" cy="34" r="4.2" fill="#1FC15A" />
  </svg>
)
export const IcMic = ({ color = '#2BA3B7', ...p }) => (
  <svg viewBox="0 0 48 48" {...p}>
    <rect x="17" y="5" width="14" height="23" rx="7" fill={color} />
    <path d="M11 24a13 13 0 0 0 26 0M24 37v6M16 43h16" {...S} stroke="#0B2530" strokeWidth="3.4" />
  </svg>
)
export const IcTools = (p) => (
  <svg viewBox="0 0 48 48" {...p}>
    <path d="M10 38 38 10" {...S} stroke="#2BA3B7" strokeWidth="4" />
    <path d="M14 12l22 24" {...S} stroke="#4A6470" strokeWidth="4" />
    <circle cx="13" cy="11" r="4.5" fill="#fff" stroke="#4A6470" strokeWidth="3" />
    <circle cx="36" cy="37" r="4.5" fill="#4A6470" />
  </svg>
)
export const IcClip = (p) => (
  <svg viewBox="0 0 48 48" {...p}>
    <rect x="11" y="9" width="26" height="34" rx="4" fill="#FCE7B5" stroke="#C99A3A" strokeWidth="2.4" />
    <rect x="18" y="5" width="12" height="7" rx="2" fill="#4A6470" />
    <path d="M17 22h14M17 29h14M17 36h9" {...S} stroke="#C99A3A" strokeWidth="2.4" />
  </svg>
)
export const IcClock = (p) => (
  <svg viewBox="0 0 24 24" {...p}>
    <circle cx="12" cy="12" r="9" {...S} stroke="#0E7F92" />
    <path d="M12 7v5l3 2" {...S} stroke="#0E7F92" />
  </svg>
)
export const IcGlobe = (p) => (
  <svg viewBox="0 0 24 24" {...p}>
    <circle cx="12" cy="12" r="9" {...S} stroke="#4A6470" />
    <path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18" {...S} stroke="#4A6470" strokeWidth="1.8" />
  </svg>
)
export const IcCam = (p) => (
  <svg viewBox="0 0 48 48" {...p}>
    <rect x="6" y="14" width="36" height="26" rx="6" fill="none" stroke="#0B2530" strokeWidth="3.4" />
    <rect x="17" y="8" width="14" height="7" rx="2" fill="#0B2530" />
    <circle cx="24" cy="27" r="6.5" fill="#E3F6F9" stroke="#2BA3B7" strokeWidth="3.4" />
  </svg>
)
export const Chev = ({ size = 22, ...p }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} {...p}>
    <path d="M9 5l7 7-7 7" {...S} strokeWidth="2.8" />
  </svg>
)
