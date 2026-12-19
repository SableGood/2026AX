-- 12/19 확정 플로우: 정비소 견적 · 선주 예약 · 정비사 확정 입력 (AI 진단 비교 · 정산 · 이력 시작)
-- 기존 행 · 기존 앱 동작 그대로 (컬럼 추가만, null 허용)
alter table public.repair_requests
  add column if not exists sail text check (sail in ('go', 'check', 'stop')),
  add column if not exists quote jsonb,
  add column if not exists booking jsonb,
  add column if not exists confirm jsonb;

-- 크기 제한 (PoC · 로그인 없음)
alter table public.repair_requests drop constraint if exists repair_requests_flow_size;
alter table public.repair_requests add constraint repair_requests_flow_size check (
  coalesce(pg_column_size(quote), 0) <= 8000
  and coalesce(pg_column_size(booking), 0) <= 1000
  and coalesce(pg_column_size(confirm), 0) <= 8000
);

-- 수정 허용 컬럼: status + quote(정비소) · booking(선주) · confirm(정비소)
grant update (status, quote, booking, confirm) on public.repair_requests to anon, authenticated;
