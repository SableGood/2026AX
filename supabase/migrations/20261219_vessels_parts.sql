-- 선박 정보 등록 · 부품 DB (12/19)
--  parts_catalog  부품 기준 정보 (규격 · 점검/교체 주기 · 제주 수급) · 출처: 팀 Notion (상민 조사 12/16) + 부품 모델링 자료 (12/18)
--  vessels        선박 등록 (KOMSA 검사원 · 정비소 입력)
--  vessel_parts   선박별 장착 부품 (실제 규격 · 마지막 교체일 · 선박별 주기)
--  repair_requests + vessel_code · part_info (의뢰 시점 선박 · 부품 정보 스냅샷 → 정비소 전달)
-- 기존 테이블 · 데이터 삭제 없음 (추가만)

-- 1) 부품 기준 정보 ---------------------------------------------------------
create table if not exists public.parts_catalog (
  part_id text primary key check (part_id ~ '^(engine_body|part_[a-z_]+)$'),
  label text not null,
  system text,
  ref_model text,        -- 기준 모델 · 대표 품번 (YANMAR 3YM30AE 기준)
  spec text,             -- 규격 (치수 · 용량)
  check_daily text,      -- 일상 점검
  check_regular text,    -- 정기 점검 · 정비
  replace_cycle text,    -- 권장 교체 주기 (표시용)
  replace_months int,    -- 계산용 (다음 교체 예정일)
  replace_hours int,     -- 계산용 (운항시간)
  check_points text,     -- 점검 포인트
  supply_type text,      -- 범용 · 반범용 · 전용
  jeju_stock text,       -- 도내 재고
  jeju_supplier text,    -- 도내 공급처
  lead_time text,        -- 총 조달 기간
  price_range text,      -- 예상 가격
  verified boolean not null default false, -- false = 조사 자료 없음 · 정비 상식 초안 (검수 필요)
  source text,
  updated_at timestamptz not null default now()
);

-- 2) 선박 ---------------------------------------------------------------------
create table if not exists public.vessels (
  code text primary key check (code ~ '^[A-Za-z0-9_-]{2,20}$'),
  name text not null check (char_length(name) between 1 and 40),
  kind text check (char_length(kind) <= 20),            -- 어선 · 레저 · 낚시어선 등
  ton numeric check (ton >= 0 and ton < 1000),
  port text check (char_length(port) <= 40),
  reg_no text check (char_length(reg_no) <= 40),       -- 선박 번호 (어선 번호 등)
  owner_name text check (char_length(owner_name) <= 40),
  owner_phone text check (char_length(owner_phone) <= 20),
  engine_model text check (char_length(engine_model) <= 60),
  engine_hp numeric check (engine_hp >= 0 and engine_hp < 10000),
  engine_year int check (engine_year between 1950 and 2100),
  engine_hours int check (engine_hours >= 0),
  reg_org_type text check (reg_org_type in ('komsa', 'shop')),  -- 입력 기관
  reg_org_name text check (char_length(reg_org_name) <= 60),
  reg_by text check (char_length(reg_by) <= 40),                -- 입력 담당자
  consent_history boolean not null default false,
  consent_share boolean not null default false,
  consent_stats boolean not null default false,
  memo text check (char_length(memo) <= 1000),
  inspected_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3) 선박별 장착 부품 ---------------------------------------------------------
create table if not exists public.vessel_parts (
  vessel_code text not null references public.vessels (code) on delete cascade on update cascade,
  part_id text not null references public.parts_catalog (part_id),
  installed_model text check (char_length(installed_model) <= 80), -- 실제 장착 규격 · 품번
  last_replaced date,
  replace_months int check (replace_months between 1 and 240),     -- 비우면 parts_catalog 기준
  note text check (char_length(note) <= 300),
  updated_at timestamptz not null default now(),
  primary key (vessel_code, part_id)
);

-- updated_at 자동 갱신 (repair_requests 와 같은 함수)
drop trigger if exists vessels_touch on public.vessels;
create trigger vessels_touch before update on public.vessels for each row execute function public.repair_requests_touch();
drop trigger if exists vessel_parts_touch on public.vessel_parts;
create trigger vessel_parts_touch before update on public.vessel_parts for each row execute function public.repair_requests_touch();

-- RLS · 권한 (대회 PoC: 로그인 없음 · anon 키)
--  parts_catalog: 읽기만 (수정은 팀이 SQL 로)
--  vessels · vessel_parts: 읽기 · 등록 · 수정 (KOMSA · 정비소 화면). 선박 삭제 불가, 부품 행만 삭제 가능
alter table public.parts_catalog enable row level security;
alter table public.vessels enable row level security;
alter table public.vessel_parts enable row level security;

drop policy if exists "catalog read" on public.parts_catalog;
create policy "catalog read" on public.parts_catalog for select to anon, authenticated using (true);
revoke insert, update, delete, truncate on public.parts_catalog from anon, authenticated;
grant select on public.parts_catalog to anon, authenticated;

drop policy if exists "vessels read" on public.vessels;
create policy "vessels read" on public.vessels for select to anon, authenticated using (true);
drop policy if exists "vessels insert" on public.vessels;
create policy "vessels insert" on public.vessels for insert to anon, authenticated with check (true);
drop policy if exists "vessels update" on public.vessels;
create policy "vessels update" on public.vessels for update to anon, authenticated using (true) with check (true);
revoke delete, truncate on public.vessels from anon, authenticated;
grant select, insert, update on public.vessels to anon, authenticated;

drop policy if exists "vparts read" on public.vessel_parts;
create policy "vparts read" on public.vessel_parts for select to anon, authenticated using (true);
drop policy if exists "vparts insert" on public.vessel_parts;
create policy "vparts insert" on public.vessel_parts for insert to anon, authenticated with check (true);
drop policy if exists "vparts update" on public.vessel_parts;
create policy "vparts update" on public.vessel_parts for update to anon, authenticated using (true) with check (true);
drop policy if exists "vparts delete" on public.vessel_parts;
create policy "vparts delete" on public.vessel_parts for delete to anon, authenticated using (true);
revoke truncate on public.vessel_parts from anon, authenticated;
grant select, insert, update, delete on public.vessel_parts to anon, authenticated;

-- 4) 정비 요청에 선박 · 부품 정보 스냅샷 -------------------------------------
alter table public.repair_requests
  add column if not exists vessel_code text,
  add column if not exists part_info jsonb;
alter table public.repair_requests drop constraint if exists repair_requests_part_info_size;
alter table public.repair_requests add constraint repair_requests_part_info_size check (
  coalesce(pg_column_size(part_info), 0) <= 8000 and coalesce(char_length(vessel_code), 0) <= 20
);
