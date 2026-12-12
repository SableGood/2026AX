-- 정비소 의뢰 테이블 (PoC · 더미/샘플 데이터 전용)
-- 선주 앱: insert + 자기 의뢰 상태 구독 / 정비소 PC: select + 상태 update, Realtime 수신
create table if not exists public.repair_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  vessel_name text not null default '샘플호' check (char_length(vessel_name) <= 40),
  symptom text check (char_length(symptom) <= 2000),
  part_id text not null check (part_id ~ '^(engine_body|part_[a-z_]+)$'),
  severity text not null check (severity in ('low', 'medium', 'high')),
  summary text check (char_length(summary) <= 1000),
  action text check (char_length(action) <= 1000),
  visual_finding text check (char_length(visual_finding) <= 1000),
  emergency_steps jsonb not null default '[]'::jsonb,
  required_parts jsonb not null default '[]'::jsonb,
  photo_thumb text check (char_length(photo_thumb) <= 60000),
  status text not null default 'new' check (status in ('new', 'accepted', 'done'))
);

create index if not exists repair_requests_created_at_idx on public.repair_requests (created_at desc);

-- updated_at 자동 갱신
create or replace function public.repair_requests_touch()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists repair_requests_touch on public.repair_requests;
create trigger repair_requests_touch before update on public.repair_requests
  for each row execute function public.repair_requests_touch();

-- RLS: 로그인 없는 PoC. 삭제 불가, 수정은 status 컬럼만 허용
alter table public.repair_requests enable row level security;

drop policy if exists "poc anon insert" on public.repair_requests;
create policy "poc anon insert" on public.repair_requests
  for insert to anon, authenticated with check (status = 'new');

drop policy if exists "poc anon select" on public.repair_requests;
create policy "poc anon select" on public.repair_requests
  for select to anon, authenticated using (true);

drop policy if exists "poc anon update status" on public.repair_requests;
create policy "poc anon update status" on public.repair_requests
  for update to anon, authenticated using (true) with check (status in ('new', 'accepted', 'done'));

revoke update on public.repair_requests from anon, authenticated;
grant update (status) on public.repair_requests to anon, authenticated;
revoke delete, truncate on public.repair_requests from anon, authenticated;

-- Realtime 송신 대상에 추가
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'repair_requests'
  ) then
    alter publication supabase_realtime add table public.repair_requests;
  end if;
end $$;
