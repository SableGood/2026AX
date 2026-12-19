-- 부품 기준 정보 · 데모 선박 3척 초기 데이터 (12/19)
-- verified = true : 팀 Notion 조사 자료 (상민 12/16 「부품별 예방 정비 주기」·「정비소 · 부품 리드타임」, 확인일 2026.12.16)
-- verified = false: 규격 = 부품 모델링 자료 (12/18), 주기 = 일반 정비 상식 초안 → 검수 필요
-- 부품 기준 정보는 다시 실행하면 갱신 · 선박 · 장착 부품은 이미 있으면 그대로 둠

insert into public.parts_catalog
  (part_id, label, system, ref_model, spec, check_daily, check_regular, replace_cycle, replace_months, replace_hours, check_points, supply_type, jeju_stock, jeju_supplier, lead_time, price_range, verified, source)
values
  ('part_battery', '축전지 (배터리)', '전기·시동', 'ODYSSEY ODP-AGM31M · 델코 DC27-80Ah / DC31-100Ah', '12V 100Ah · CCA 925 · 330×173×226 mm',
   '매 출항 전 · 전압 게이지 확인', '매월 1회 · 비중 · 단자 부식', '2~3년 (부하 테스트 용량 70% 이하 시)', 30, null,
   '무부하 12.6V 이상 유지, 터미널 백화(염분 부식) 제거 · 방청 그리스, 전해액 수위', '범용 (용량 · 단자 규격 일치 시)', '상시 취급 (확인 필요)', '제주마린 · 도내 배터리 전문점', '3~5일 (도외 주문 시 선편 화물)', '145,000~183,000원 · 터미널 9,000~26,000원', true, 'Notion 상민 조사 12/16'),
  ('part_starter_motor', '시동 모터', '전기·시동', 'YANMAR 3YM30 순정 12V 1.4kW (참고 124070-77010)', '길이 208 mm · 플랜지 Ø89 mm · 피니언 Ø34.5 mm 11T',
   '매 출항 전 · 시동음 · 회전력', '매 500시간 또는 6개월', '2,000~3,000시간 또는 3~5년 (예방 분해 정비 · 교체)', 48, 2500,
   '배선 단자 이완 · 녹, 마그네틱 접점 마모, 피니언 기어 리턴 불량', '전용 (엔진 · 플라이휠 잇수 종속)', '재고 확인 필요 (주문 조달 비중 높음)', '커민스 제주 · 제조사 지정 수리점', '3~6일', '30만~100만 원 · 솔레노이드 5만~15만 원', true, 'Notion 상민 조사 12/16'),
  ('part_alternator_belt', '발전기 V벨트', '전기·시동', 'PIX-Force AVX13X1000 (코그 V벨트)', '윗폭 13 × 두께 10 mm · 외주 1,000 mm',
   '매 출항 전 · 균열 · 장력', '매 250시간 또는 3개월', '500~1,000시간 또는 1~2년', 18, 750,
   '눌렀을 때 유격 10~15 mm, 코그 균열 · 경화 · 유분 오염, 풀리 정렬', '반범용 (단면 · 길이 일치 시)', '상시 취급 (확인 필요)', '새한상사 · 도내 벨트 상사', '2~4일', '15,000~45,000원', true, 'Notion 상민 조사 12/16'),
  ('part_water_pump', '냉각수 펌프 (임펠러)', '냉각', 'YANMAR 128397-42500 계열 · 임펠러 128990-42200', '임펠러 Ø65 × 폭 50.2 mm · 축 Ø16 mm · 날개 10장',
   '매 출항 전 · 배기구 해수 토출량', '매 250~300시간 또는 6개월', '임펠러 매 500시간 또는 연 1회 · 펌프 본체 2,000~3,000시간', 12, 500,
   '임펠러 날개 찢어짐 · 변형, 웨어 플레이트 편마모, 메카니컬 씰 누수', '전용 (펌프 · 샤프트 형태 종속)', '상시 취급 (임펠러, 확인 필요)', '새한상사 (JMP 공식 판매처)', '2~4일', '임펠러 3만~12만 원 · 펌프 30만~80만 원', true, 'Notion 상민 조사 12/16'),
  ('part_sea_strainer', '해수 스트레이너', '냉각', 'VETUS FTR330/25', '높이 162 mm · 뚜껑 Ø148 mm · 호스 Ø25 mm',
   '매 출항 전후 · 투명 커버 육안', '매 50~100시간 · 거름망 세척', '거름망 · O링 파손 · 경화 시 (통상 1~2년)', 18, null,
   '비닐 · 해초 · 모래 제거, 투명 커버 미세 크랙(공기 유입), O링 기밀', '범용 (배관 인치 규격 일치 시)', '재고 확인 필요 (대형 청동 하우징)', '새한상사 · 헤이마린 · 도내 선구점', '2~4일', '소형 13,000~21,000원 · 청동 40만~61.5만 원', true, 'Notion 상민 조사 12/16'),
  ('part_fuel_filter', '연료 필터 · 유수분리기', '연료', 'YANMAR REC104500-55710 · Racor 500FG (엘리먼트 S3227)', '필터 Ø80 × 76 mm 스핀온 · 유수분리기 292×147×122 mm (보울 109 ml)',
   '매 출항 전 · 누유 · 하부 볼 수분', '매 250시간 필터 점검 · 50~100시간 수분 드레인', '필터 매 500시간 또는 연 1회 · 유수분리 엘리먼트 250~500시간 또는 연 1회', 12, 500,
   '슬러지 · 파라핀 왁스 누적, 에어 빼기 볼트 · 가스켓 기밀, 보울 물 배출', '전용 (필터) · 반범용 (유수분리기)', '상시 취급 (확인 필요)', '새한상사 · 제주마린 · 헤이마린', '2~4일', '필터 15,000~45,000원 · 엘리먼트 11,000~53,000원', true, 'Notion 상민 조사 12/16'),
  ('part_oil_filter', '엔진오일 필터', '윤활', 'YANMAR 119305-35151', 'Ø67 × 63 mm 스핀온',
   '매 출항 전 · 오일 레벨 · 누유', '엔진오일 교환 때 함께 점검', '엔진오일과 함께 교체 (초안 · 250시간 또는 연 1회)', 12, 250,
   '오일 압력 경고등, 필터 가스켓 누유, 오일 오염', '전용', '확인 필요', '새한상사 · 커민스 제주', '2~4일 (추정)', '확인 필요', false, '규격: 부품 모델링 자료 12/18 · 주기: 초안'),
  ('part_heat_exchanger', '열교환기', '냉각', '3YM30 순정 (냉각수 탱크 일체형)', '원통 약 Ø100 × 300 mm (추정)',
   '매 출항 전 · 청수(냉각수) 레벨', '초안 · 연 1회 튜브 청소 · 방식 아연 점검', '초안 · 부식 · 누설 시 교체', null, null,
   '해수 배출 정상인데 과열, 청수 감소, 압력 캡 누수', '전용', '확인 필요', '커민스 제주 · 제조사 지정 수리점', '확인 필요', '확인 필요', false, '규격: 부품 모델링 자료 12/18 · 주기: 초안'),
  ('part_fuel_injector', '연료 분사노즐', '연료', '3YM30 순정 노즐 홀더 (간접분사 · 3개)', '약 Ø20 × 60 mm (추정) · 실린더당 1개',
   '배기 연기 색 확인', '초안 · 1,500시간 분사 압력 점검', '초안 · 분사 불량 시 교체', null, 1500,
   '검은 연기, 노킹, 엔진 부조', '전용', '확인 필요', '커민스 제주 · 제조사 지정 수리점', '확인 필요', '확인 필요', false, '규격: 부품 모델링 자료 12/18 · 주기: 초안'),
  ('part_turbocharger', '과급기 (터보)', '배기·흡기', '3YM30AE 해당 없음 (자연흡기)', '-',
   '-', '-', '-', null, null, '터보 장착 엔진만 해당', '전용', '-', '-', '-', '-', false, '부품 모델링 자료 12/18'),
  ('part_exhaust_elbow', '배기 엘보', '배기·흡기', 'L형 믹싱 엘보 (호환 128890-13530)', '배기 출구 Ø51 mm · 냉각수 Ø17 mm 니플 · 사각 4볼트',
   '매 출항 전 · 배기 쪽 누수 · 연기', '초안 · 연 1회 카본 · 부식 점검', '초안 · 부식 · 막힘 시 (통상 3~5년)', 48, null,
   '엘보 부식, 카본 막힘, 배압 상승', '전용', '확인 필요', '커민스 제주 · 제조사 지정 수리점', '확인 필요', '확인 필요', false, '규격: 부품 모델링 자료 12/18 · 주기: 초안'),
  ('part_gearbox', '감속기 (클러치)', '동력전달', 'Kanzaki KM2P-1', '중량 10 kg · 길이 약 210 mm',
   '출항 시 전후진 전환 확인', '초안 · 감속기 오일 연 1회 교환', '초안 · 미끄러짐 · 소음 시 오버홀', null, null,
   '클러치 미끄러짐, 기어 소음, 감속기 오일 부족', '전용', '확인 필요', '제조사 지정 수리점', '확인 필요', '확인 필요', false, '규격: 부품 모델링 자료 12/18 · 주기: 초안'),
  ('part_stern_gland', '선미관 그랜드', '동력전달', '그랜드 패킹식 스터핑 박스', '추진축 Ø25 mm · 그랜드 약 Ø70 × 90 mm (추정)',
   '매 출항 전 · 축 주변 누수 · 발열', '초안 · 6개월마다 패킹 조임 점검', '초안 · 그랜드 패킹 1~2년', 18, null,
   '축 주변 누수 과다, 발열, 빌지 증가', '반범용 (축 지름 일치 시)', '확인 필요', '도내 선구점', '확인 필요', '확인 필요', false, '규격: 부품 모델링 자료 12/18 · 주기: 초안'),
  ('part_bilge_pump', '빌지 펌프', '배수', 'Rule 500 GPH 자동 수중 펌프', '74 × 107 × 64 mm · 12/24V · 출구 20 mm',
   '매 출항 전 · 작동음 · 플로트 스위치', '초안 · 월 1회 흡입 스트레이너 청소', '초안 · 3~5년 또는 작동 불량 시', 48, null,
   '바닥 물 고임, 플로트 스위치 고착, 배선 부식', '범용', '확인 필요', '도내 선구점 · 헤이마린', '확인 필요', '확인 필요', false, '규격: 부품 모델링 자료 12/18 · 주기: 초안'),
  ('engine_body', '엔진 본체', '본체', 'YANMAR 3YM30AE (3기통 21.3 kW · 감속기 KM2P-1)', '715 × 463 × 545 mm · 보어 × 스트로크 80 × 84 mm',
   '매 출항 전 · 오일 · 냉각수 · 누유', '초안 · 엔진오일 250시간 또는 연 1회', '-', null, null,
   '이상 소음 · 진동, 누유, 배기 연기', '전용', '-', '커민스 제주 · 제조사 지정 수리점', '-', '-', false, '부품 모델링 자료 12/18')
on conflict (part_id) do update set
  label = excluded.label, system = excluded.system, ref_model = excluded.ref_model, spec = excluded.spec,
  check_daily = excluded.check_daily, check_regular = excluded.check_regular, replace_cycle = excluded.replace_cycle,
  replace_months = excluded.replace_months, replace_hours = excluded.replace_hours, check_points = excluded.check_points,
  supply_type = excluded.supply_type, jeju_stock = excluded.jeju_stock, jeju_supplier = excluded.jeju_supplier,
  lead_time = excluded.lead_time, price_range = excluded.price_range, verified = excluded.verified, source = excluded.source,
  updated_at = now();

-- 데모 선박 3척 (앱 src/lib/vessels.js 와 같은 코드)
insert into public.vessels (code, name, kind, ton, port, owner_name, engine_model, engine_hp, engine_year, engine_hours, reg_org_type, reg_org_name, reg_by, consent_history, consent_share)
values
  ('HL001', '한림호', '연안 어선', 4.9, '한림항', '김OO', 'YANMAR 3YM30AE', 29, 2019, 2140, 'shop', '한림정비', '정비사', true, true),
  ('SG002', '서귀호', '연안 어선', 7.9, '서귀포항', '박OO', 'YANMAR 3YM30AE', 29, 2016, 4310, 'komsa', 'KOMSA 제주지사', '검사원', true, true),
  ('AW003', '애월호', '낚시 어선', 2.5, '애월항', '이OO', 'YANMAR 3YM30AE', 29, 2022, 860, 'shop', '한림정비', '정비사', true, true)
on conflict (code) do nothing;

-- 장착 부품 (터보 제외 13종 · 마지막 교체일은 선박마다 다르게)
insert into public.vessel_parts (vessel_code, part_id, installed_model, last_replaced)
select v.code, c.part_id, c.ref_model,
  (current_date - ((v.age + (abs(hashtext(c.part_id)) % 200)) || ' days')::interval)::date
from (values ('HL001', 120), ('SG002', 300), ('AW003', 30)) as v(code, age)
cross join public.parts_catalog c
where c.part_id not in ('part_turbocharger', 'engine_body')
on conflict (vessel_code, part_id) do nothing;
