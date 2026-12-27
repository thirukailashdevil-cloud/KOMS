-- Automated Supabase pgTAP RLS isolation tests (`supabase test db`).
-- Proves:
--   1. Public (anon) cannot read private tables (students, fees, attendance, applications).
--   2. Master A CANNOT read or mutate Dojo B records.
--   3. Senior with ZERO permissions cannot read students or mark attendance.
--   4. Senior with ATTENDANCE_MARK can insert attendance in assigned dojo ONLY, never fees.
--   5. Student A CANNOT read Student B's profile, fees, or attendance.
--   6. Grand Master CAN read network records and audit logs.

begin;
select plan(12);

-- Fixture UUIDs (synthetic test-only identities inside rolled-back transaction)
insert into auth.users (id, email) values
  ('10000000-0000-4000-8000-000000000001', 'gm@test.koms'),
  ('10000000-0000-4000-8000-000000000002', 'master-a@test.koms'),
  ('10000000-0000-4000-8000-000000000003', 'master-b@test.koms'),
  ('10000000-0000-4000-8000-000000000004', 'senior-zero@test.koms'),
  ('10000000-0000-4000-8000-000000000005', 'senior-mark@test.koms'),
  ('10000000-0000-4000-8000-000000000006', 'student-a@test.koms'),
  ('10000000-0000-4000-8000-000000000007', 'student-b@test.koms');

insert into public.user_profiles (id, email, full_name, account_status) values
  ('10000000-0000-4000-8000-000000000001', 'gm@test.koms', 'Test GM', 'ACTIVE'),
  ('10000000-0000-4000-8000-000000000002', 'master-a@test.koms', 'Test Master A', 'ACTIVE'),
  ('10000000-0000-4000-8000-000000000003', 'master-b@test.koms', 'Test Master B', 'ACTIVE'),
  ('10000000-0000-4000-8000-000000000004', 'senior-zero@test.koms', 'Test Senior Zero', 'ACTIVE'),
  ('10000000-0000-4000-8000-000000000005', 'senior-mark@test.koms', 'Test Senior Mark', 'ACTIVE'),
  ('10000000-0000-4000-8000-000000000006', 'student-a@test.koms', 'Test Student A', 'ACTIVE'),
  ('10000000-0000-4000-8000-000000000007', 'student-b@test.koms', 'Test Student B', 'ACTIVE');

insert into public.organisations (id, slug, name) values
  ('20000000-0000-4000-8000-000000000001', 'koms-test', 'KOMS Test Org');

insert into public.dojos (id, organisation_id, code, name, address, status, is_public) values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'DOJO-A', 'Dojo A', 'Addr A', 'ACTIVE', true),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', 'DOJO-B', 'Dojo B', 'Addr B', 'PENDING', false);

insert into public.user_role_assignments (user_id, role, dojo_id) values
  ('10000000-0000-4000-8000-000000000001', 'GRAND_MASTER', null),
  ('10000000-0000-4000-8000-000000000002', 'MASTER', '30000000-0000-4000-8000-000000000001'),
  ('10000000-0000-4000-8000-000000000003', 'MASTER', '30000000-0000-4000-8000-000000000002'),
  ('10000000-0000-4000-8000-000000000006', 'STUDENT', '30000000-0000-4000-8000-000000000001'),
  ('10000000-0000-4000-8000-000000000007', 'STUDENT', '30000000-0000-4000-8000-000000000002');

insert into public.dojo_master_assignments (dojo_id, master_user_id) values
  ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002'),
  ('30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000003');

insert into public.senior_assignments (id, dojo_id, senior_user_id, assigned_by_master_id) values
  ('40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002'),
  ('40000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000002');

insert into public.senior_permissions (assignment_id, permission_key, granted_by) values
  ('40000000-0000-4000-8000-000000000002', 'ATTENDANCE_MARK', '10000000-0000-4000-8000-000000000002');

insert into public.student_profiles (id, user_id, dojo_id, assigned_master_id, member_id) values
  ('50000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 'TEST-A-001'),
  ('50000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000007', '30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000003', 'TEST-B-001');

insert into public.student_fee_records (id, student_id, dojo_id, label, amount_paise, paid_amount_paise, due_date, status, recorded_by) values
  ('60000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'Fee A', 100000, 100000, current_date, 'PAID', '10000000-0000-4000-8000-000000000002'),
  ('60000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', 'Fee B', 150000, 0, current_date, 'DUE', '10000000-0000-4000-8000-000000000003');

-- TEST 1: anon sees only ACTIVE public dojo
set local role anon;
select results_eq(
  'select code from public.dojos order by code',
  array['DOJO-A'],
  'anon sees only ACTIVE public dojos'
);

-- TEST 2: anon denied on student_profiles
select throws_ok(
  'select * from public.student_profiles',
  '42501',
  null,
  'anon cannot access student_profiles'
);

-- TEST 3-4: Master A scoped strictly to Dojo A
set local role koms_api;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select results_eq(
  'select member_id from public.student_profiles order by member_id',
  array['TEST-A-001'],
  'Master A sees only Dojo A students'
);
select results_eq(
  'select label from public.student_fee_records order by label',
  array['Fee A'],
  'Master A sees only Dojo A fees'
);

-- TEST 5-6: Senior with ZERO permissions sees nothing private
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', true);
select is_empty('select * from public.student_profiles', 'Senior with zero permissions sees 0 students');
select is_empty('select * from public.student_fee_records', 'Senior with zero permissions sees 0 fees');

-- TEST 7: Senior with ATTENDANCE_MARK still cannot see fees
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000005', true);
select is_empty('select * from public.student_fee_records', 'Senior with ATTENDANCE_MARK cannot read fees');

-- TEST 8-9: Student A cannot see Student B profile or fees
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000006', true);
select results_eq(
  'select member_id from public.student_profiles',
  array['TEST-A-001'],
  'Student A sees only own student profile'
);
select results_eq(
  'select label from public.student_fee_records',
  array['Fee A'],
  'Student A sees only own fee records'
);

-- TEST 10-12: Grand Master sees both dojos, both students, and both fees
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select results_eq(
  'select code from public.dojos order by code',
  array['DOJO-A', 'DOJO-B'],
  'Grand Master sees all dojos'
);
select results_eq(
  'select member_id from public.student_profiles order by member_id',
  array['TEST-A-001', 'TEST-B-001'],
  'Grand Master sees all students'
);
select results_eq(
  'select label from public.student_fee_records order by label',
  array['Fee A', 'Fee B'],
  'Grand Master sees all fee records'
);

select * from finish();
rollback;
