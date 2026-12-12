# 기관실 3D 예방정비 PoC (2026 제주 AX 해커톤)

Vite + React(JavaScript) · three / @react-three/fiber / drei · Supabase · Gemini

## 로컬 실행
1. Node.js LTS 설치 (https://nodejs.org)
2. `npm install`
3. `.env.example` 을 복사해 `.env.local` 을 만들고 키 입력 (`.env.local` 은 Git에 올라가지 않음)
4. `npm run dev` → 터미널에 뜨는 `http://localhost:5173` 접속

## 구조
- `src/lib/parts.js` 부품 14개 ID(대소문자 정확히)·계통·대표 증상(hint), 빌지 펌프 슬롯 좌표. 부품을 추가하면 Gemini 프롬프트/스키마에도 자동 반영
- `src/three/shipLayout.js` 선체 치수, 기관실·조타실·추진축 위치 (+x 선수, +z 우현)
- `src/three/ShipHull.jsx` 코드로 만든 반투명 선체, 기관실 격벽, 추진축·프로펠러
- `src/three/EngineScene.jsx` 로드 직후 material.clone(), 본체 반투명(0.25), 선택 부품 붉은 점멸, 슬롯 이동
- `src/three/PlaceholderEngine.jsx` .glb 가 나오기 전 쓰는 더미 엔진룸 (엔진 기준 상대 좌표)
- `src/lib/gemini.js` 증상 텍스트 → 고정 JSON `{part_id, severity, summary, action}`. 모델은 파일 맨 위 `DEFAULT_GEMINI_MODEL` 한 줄(또는 환경변수 `VITE_GEMINI_MODEL`)로 바꿉니다
- `src/lib/supabase.js` Supabase 클라이언트 (키 없으면 null)

## Blender .glb 교체
메쉬 이름을 부품 ID와 똑같이 짓고 Ctrl+A(All Transforms) 후 Export → `public/models/engine.glb` 에 넣고
`src/App.jsx` 의 `GLB_URL` 을 `'/models/engine.glb'` 로 바꾸면 됩니다.
엔진 바닥 중심을 원점(0,0,0), 선수 방향을 +X 로 모델링하면 선체 안 기관실 자리에 그대로 들어갑니다.

> PoC 단계라 Gemini 키가 브라우저에 노출됩니다. 공개 전에는 서버(Supabase Edge Function 등)로 옮기세요.
