# 기관실 3D 예방정비 PoC (2026 제주 AX 해커톤)

Vite + React(JavaScript) · three / @react-three/fiber / drei · Supabase · Gemini

## 로컬 실행
1. Node.js LTS 설치 (https://nodejs.org)
2. `npm install`
3. `.env.example` 을 복사해 `.env.local` 을 만들고 키 입력 (`.env.local` 은 Git에 올라가지 않음)
4. `npm run dev` → 터미널에 뜨는 `http://localhost:5173` 접속

## 화면 (주소 # 뒤 · 맨 위 탭으로 전환: 선주 · 점검원 · 정비소)
- `/#/` 선주 모바일 뷰: 밝은 고대비 기본(흰 바탕 · 짙은 글씨 · 18px 이상), 🌙 버튼으로 다크 전환(기기에 저장). '증상 선택' 펼침 목록(중복 선택) + 직접 입력/음성, 응급조치 3단계, 정비소 의뢰하기. 원본 JSON · 빌지 펌프 위치 숨김, 부품 버튼은 '전문가용'으로 접힘
- `/#/shop` 정비소 PC 뷰(다크): 선주 의뢰 실시간 수신 → 3D 부품 강조, 접수 / 수리 완료 처리 → 선주 화면에 바로 반영
- `/#/setup` 점검원 초기 설정 뷰(다크): 기존 화면. 원본 JSON, 부품 전체, 빌지 펌프 위치
- `?mock=1` 붙이면 AI 키 없이 샘플 결과로 시연 (키 없을 때도 자동 샘플 모드)

- `src/lib/parts.js` 부품 14개 ID(대소문자 정확히)·계통·대표 증상(hint), 빌지 펌프 슬롯 좌표. 부품을 추가하면 Gemini 프롬프트/스키마에도 자동 반영
- `src/three/shipLayout.js` 선체 치수, 기관실·조타실·추진축 위치 (+x 선수, +z 우현)
- `src/three/ShipHull.jsx` 코드로 만든 반투명 선체, 기관실 격벽, 추진축·프로펠러
- `src/three/EngineScene.jsx` 로드 직후 material.clone(), 본체 반투명(0.25), 선택 부품 붉은 점멸, 슬롯 이동
- `src/three/PlaceholderEngine.jsx` .glb 가 나오기 전 쓰는 더미 엔진룸 (엔진 기준 상대 좌표)
- `src/lib/gemini.js` 증상 텍스트(+사진) → 고정 JSON `{part_id, severity, summary, visual_finding, emergency_steps[3], action, required_parts[]}`. 모델은 파일 맨 위 `DEFAULT_GEMINI_MODEL` 한 줄(또는 환경변수 `VITE_GEMINI_MODEL`)로 바꿉니다
- `src/lib/supabase.js` Supabase 클라이언트 (키 없으면 null)
- `src/lib/requests.js` 정비소 의뢰 전송 · 목록 · 상태 변경 · Realtime 구독 (테이블 `repair_requests`, SQL: `supabase/migrations/`)
- `src/lib/samples.js` 증상 예시 6개(일상어 라벨) + 샘플 결과 (대회 전 더미 데이터)
- `src/views/` OwnerView(선주) · ShopView(정비소) · SetupView(점검원)

## AI 진단 검증 · 안전 규칙
- `src/lib/manual.js` 부품별 매뉴얼 요약 (선주 말 · 현상 · 운항 판단 기준) → Gemini 프롬프트에 포함. 출처: 상민 Notion 부품 증상 정리(KOMSA 자가점검표)
- `src/lib/prompt.js` 프롬프트 · 응답 스키마(`confidence` 0~1 추가) · 응답 정리. 앱과 평가 스크립트가 같은 코드 사용
- `src/lib/safety.js` 안전 규칙: 위험 키워드(화재 · 기관실 연기 · 침수 · 엔진 정지 · 추진 불가 · 오일 압력, 한·영·베·인니) → 빨강 강제 / 주의 키워드 → 최소 노랑 / 확신도 0.6 미만 초록 → 노랑 / 하향 금지. 결과에 `sail_ai`(원래 AI 판단) · `safety`(걸린 규칙) 기록
- `eval/cases.json` 평가셋 36건 (일상어 · 전문어 · 외국어 · 위험 · 정상, 정답 부품 + 정답 신호등)
- `npm run eval` 실제 Gemini 로 채점 → `eval/results/latest.md` (부품 일치 · 신호등 일치 · 빨강 놓침, 매뉴얼 넣기 전/후 비교). 키는 `.env.local` 의 `VITE_GEMINI_API_KEY` 사용
- `npm run eval -- --rules-only` Gemini 없이 안전 규칙만 채점

## 오프라인 (PWA)
- `vite-plugin-pwa` (설정: `vite.config.js`). 배포 후 한 번 열면 앱 화면 · 3D · `public/models/*.glb` 를 기기에 저장 → 비행기 모드에서도 실행
- 홈 화면 설치: Android 크롬 메뉴 → '홈 화면에 추가' / 아이폰 사파리 공유 → '홈 화면에 추가'
- 오프라인 동작: 상단 📵 안내 막대, 마지막 진단 결과 다시 열람(`src/lib/offline.js`, localStorage), AI 대신 기기 내장 예시로 '오프라인 임시 진단'(화면에 AI 아님 표시), 정비소 의뢰는 기기에 보관 → 연결되면 자동 전송
- 새 배포 반영: 앱을 완전히 닫았다 다시 열면 자동 교체 (`registerType: 'autoUpdate'`)
- 아이콘: `public/icon.svg` 원본 → `pwa-192.png` · `pwa-512.png` · `maskable-512.png` · `apple-touch-icon.png`

## Blender .glb 교체
메쉬 이름을 부품 ID와 똑같이 짓고 Ctrl+A(All Transforms) 후 Export → `public/models/engine.glb` 에 넣고
`src/App.jsx` 의 `GLB_URL` 을 `'/models/engine.glb'` 로 바꾸면 됩니다.
엔진 바닥 중심을 원점(0,0,0), 선수 방향을 +X 로 모델링하면 선체 안 기관실 자리에 그대로 들어갑니다.

> PoC 단계라 Gemini 키가 브라우저에 노출됩니다. 공개 전에는 서버(Supabase Edge Function 등)로 옮기세요.
