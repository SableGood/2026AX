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

## Blender .glb 넣기
### 바로 확인 (주소 뒤에 붙이기)
- `?model=test` 더미 .glb 4개를 부품 자리에 끼워 넣기 (나머지 부품은 코드 더미). 연결표: `src/lib/models.js` `TEST_MODELS`
  - test_1 → engine_body · test_2 → part_water_pump · test_3 → part_fuel_filter · test_4 → part_bilge_pump
  - 크기·위치는 코드 더미의 같은 부품 자리에 자동 맞춤 (원본 비율 유지)
- `?glb=/models/파일.glb` 파일 1개를 그대로 로드 → 3D 화면 오른쪽 아래에 메쉬 수 · 부품 ID 일치 수 · 이름 불일치 목록 표시
- 예: `https://2026ax-lovat.vercel.app/?model=test#/setup`

### Blender 규칙 (점멸 · 탭 선택이 붙는 조건)
- Outliner 오브젝트 이름 = 부품 ID (대소문자 그대로, 예: `part_water_pump`). 메쉬 데이터 이름은 상관없음
- 같은 부품 여러 개(분사노즐 4개 등): Blender가 붙이는 `.001` `.002` 그대로 둬도 됨 (앱에서 자동 제거)
- 부품 ID 아닌 오브젝트(볼트, 브래킷 등)는 아무 이름 가능 → 화면에만 보이고 점멸 없음
- 단위 m · 엔진 바닥 중심 = 원점(0,0,0)
- 방향: 선수(앞) = Blender +X, 위 = +Z, 우현 = -Y, 좌현 = +Y (glTF 변환 후 앱 좌표 +x 선수 · +y 위 · +z 우현)
- 크기 참고(코드 더미): 엔진 본체 1.4 × 0.7 × 0.7 m, 빌지 펌프 0.2 m 내외
- 내보내기 전 오브젝트 전체 선택 → Ctrl+A → All Transforms
- File → Export → glTF 2.0 (.glb): Format `glTF Binary (.glb)`, Include `Selected Objects` 또는 전체, Transform `+Y Up` 체크(기본값), Apply Modifiers 체크

### 완성 엔진 교체
- 모든 부품이 든 .glb 1개를 `public/models/engine.glb` 로 넣기
- `src/lib/models.js` 의 `ENGINE_GLB` 를 `'/models/engine.glb'` 로 변경 → 코드 더미 대신 사용

### 받은 더미 test_1~4 상태 (12/13)
- 파일 4개 모두 정상 로드
- 오브젝트 이름이 전부 `Cube` → 부품 ID 불일치 (`?model=test` 연결표로 임시 해결)
- 위치 (X -1.09, Y 1.87, Z 3.51) · 크기 2~6 m → 그대로 넣으면 엔진 위 3.5 m 공중에 거대한 상자. 원점 · 실제 크기 기준으로 다시 배치 필요

> PoC 단계라 Gemini 키가 브라우저에 노출됩니다. 공개 전에는 서버(Supabase Edge Function 등)로 옮기세요.
