-- KOMS Schema Migration 0002
-- Row-Level Security (RLS), restricted backend API role, and least-privilege grants.
-- SECURITY RULES:
--   1. Never use user_metadata claims in RLS.
--   2. Never use deprecated auth.role(). Always use TO authenticated / TO anon.
--   3. Internal helper functions live in non-exposed schema `koms_internal`.
--   4. UPDATE policies always specify both USING and WITH CHECK.
--   5. audit_logs, student_belt_history, fee_record_events, attendance_corrections are append-only.

-- Restricted API database role (NOBYPASSRLS)
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'koms_api') then
    create role koms_api noinherit login nobypassrls;
  end if;
end;
$$;

-- Helper functions inside non-exposed schema `koms_internal`
-- Always derive identity from (select auth.uid()) — never from request body or user_metadata.
create or replace function koms_internal.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.user_profiles up
    where up.id = (select auth.uid())
      and up.account_status = 'ACTIVE'
  );
$$;

create or replace function koms_internal.is_grand_master()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.user_role_assignments ura
    join public.user_profiles up on up.id = ura.user_id
    where ura.user_id = (select auth.uid())
      and ura.role = 'GRAND_MASTER'
      and ura.is_active = true
      and ura.dojo_id is null
      and up.account_status = 'ACTIVE'
  );
$$;

create or replace function koms_internal.is_master_of_dojo(target_dojo_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.dojo_master_assignments dma
    join public.user_profiles up on up.id = dma.master_user_id
    where dma.master_user_id = (select auth.uid())
      and dma.dojo_id = target_dojo_id
      and dma.is_active = true
      and up.account_status = 'ACTIVE'
  );
$$;

create or replace function koms_internal.has_senior_permission(target_dojo_id uuid, req_perm public.senior_permission_key)
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.senior_assignments sa
    join public.senior_permissions sp on sp.assignment_id = sa.id
    join public.user_profiles up on up.id = sa.senior_user_id
    where sa.senior_user_id = (select auth.uid())
      and sa.dojo_id = target_dojo_id
      and sa.is_active = true
      and sp.permission_key = req_perm
      and up.account_status = 'ACTIVE'
  );
$$;

create or replace function koms_internal.is_student_self(target_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.student_profiles sp
    join public.user_profiles up on up.id = sp.user_id
    where sp.id = target_student_id
      and sp.user_id = (select auth.uid())
      and up.account_status = 'ACTIVE'
  );
$$;

-- Revoke broad default privileges from PUBLIC on helper schema/functions
revoke all on schema koms_internal from public, anon;
grant usage on schema koms_internal to authenticated, koms_api;
revoke execute on all functions in schema koms_internal from public, anon;
grant execute on all functions in schema koms_internal to authenticated, koms_api;

-- Revoke broad default grants on public tables, then grant minimum required privileges
revoke all on all tables in schema public from anon, authenticated;

-- Public read-only tables
grant select on public.organisations, public.dojos, public.belt_levels, public.events, public.tournaments, public.tournament_categories, public.announcements, public.announcement_targets to anon;

-- Authenticated / API role table privileges (all guarded by RLS below)
grant select, insert, update, delete on all tables in schema public to koms_api;
revoke update, delete on public.audit_logs, public.student_belt_history, public.fee_record_events, public.attendance_corrections from koms_api, authenticated, anon;

grant select on all tables in schema public to authenticated;
grant insert, update on public.user_profiles, public.student_applications, public.master_applications, public.dojo_applications, public.device_tokens, public.notifications to authenticated;
grant usage on schema public to anon, authenticated, koms_api;

-- ============================================================================
-- ENABLE RLS ON EVERY SINGLE TABLE
-- ============================================================================
alter table public.organisations enable row level security;
alter table public.user_profiles enable row level security;
alter table public.user_role_assignments enable row level security;
alter table public.dojos enable row level security;
alter table public.dojo_master_assignments enable row level security;
alter table public.senior_assignments enable row level security;
alter table public.senior_permissions enable row level security;
alter table public.dojo_applications enable row level security;
alter table public.master_applications enable row level security;
alter table public.student_applications enable row level security;
alter table public.belt_levels enable row level security;
alter table public.student_profiles enable row level security;
alter table public.student_guardians enable row level security;
alter table public.attendance_sessions enable row level security;
alter table public.attendance_records enable row level security;
alter table public.attendance_corrections enable row level security;
alter table public.qr_pass_nonces enable row level security;
alter table public.fee_structures enable row level security;
alter table public.student_fee_records enable row level security;
alter table public.fee_record_events enable row level security;
alter table public.grading_assessments enable row level security;
alter table public.belt_promotion_requests enable row level security;
alter table public.student_belt_history enable row level security;
alter table public.tournaments enable row level security;
alter table public.tournament_categories enable row level security;
alter table public.tournament_registrations enable row level security;
alter table public.tournament_results enable row level security;
alter table public.events enable row level security;
alter table public.event_registrations enable row level security;
alter table public.achievements enable row level security;
alter table public.certificates enable row level security;
alter table public.announcements enable row level security;
alter table public.announcement_targets enable row level security;
alter table public.notifications enable row level security;
alter table public.device_tokens enable row level security;
alter table public.media_assets enable row level security;
alter table public.audit_logs enable row level security;

-- ============================================================================
-- PUBLIC / COMMON POLICIES
-- ============================================================================
create policy "orgs_public_read" on public.organisations for select to anon, authenticated, koms_api using (true);
create policy "belts_public_read" on public.belt_levels for select to anon, authenticated, koms_api using (true);

create policy "dojos_public_active_read" on public.dojos
  for select to anon, authenticated, koms_api
  using (status = 'ACTIVE' and is_public = true);

create policy "dojos_scoped_read" on public.dojos
  for select to authenticated, koms_api
  using (
    koms_internal.is_grand_master()
    or koms_internal.is_master_of_dojo(id)
    or exists (select 1 from public.senior_assignments sa where sa.dojo_id = id and sa.senior_user_id = (select auth.uid()) and sa.is_active)
    or exists (select 1 from public.student_profiles sp where sp.dojo_id = id and sp.user_id = (select auth.uid()))
  );

create policy "dojos_gm_manage" on public.dojos
  for all to authenticated, koms_api
  using (koms_internal.is_grand_master())
  with check (koms_internal.is_grand_master());

create policy "dojos_master_update_own" on public.dojos
  for update to authenticated, koms_api
  using (koms_internal.is_master_of_dojo(id))
  with check (koms_internal.is_master_of_dojo(id));

-- ============================================================================
-- USER PROFILES & ROLE ASSIGNMENTS
-- ============================================================================
create policy "user_profiles_self_select" on public.user_profiles
  for select to authenticated, koms_api
  using (id = (select auth.uid()) or koms_internal.is_grand_master());

create policy "user_profiles_master_read_dojo_members" on public.user_profiles
  for select to authenticated, koms_api
  using (
    exists (
      select 1 from public.student_profiles sp
      where sp.user_id = public.user_profiles.id
        and (
          koms_internal.is_master_of_dojo(sp.dojo_id)
          or koms_internal.has_senior_permission(sp.dojo_id, 'STUDENT_VIEW')
        )
    )
  );

create policy "user_profiles_self_update" on public.user_profiles
  for update to authenticated, koms_api
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "role_assignments_self_or_gm_read" on public.user_role_assignments
  for select to authenticated, koms_api
  using (user_id = (select auth.uid()) or koms_internal.is_grand_master());

create policy "role_assignments_gm_manage" on public.user_role_assignments
  for all to authenticated, koms_api
  using (koms_internal.is_grand_master())
  with check (koms_internal.is_grand_master());

-- ============================================================================
-- DOJO MASTER & SENIOR ASSIGNMENTS
-- ============================================================================
create policy "master_assignments_read" on public.dojo_master_assignments
  for select to authenticated, koms_api
  using (master_user_id = (select auth.uid()) or koms_internal.is_grand_master());

create policy "master_assignments_gm_manage" on public.dojo_master_assignments
  for all to authenticated, koms_api
  using (koms_internal.is_grand_master())
  with check (koms_internal.is_grand_master());

create policy "senior_assignments_read" on public.senior_assignments
  for select to authenticated, koms_api
  using (
    senior_user_id = (select auth.uid())
    or koms_internal.is_grand_master()
    or koms_internal.is_master_of_dojo(dojo_id)
  );

create policy "senior_assignments_master_manage" on public.senior_assignments
  for all to authenticated, koms_api
  using (koms_internal.is_master_of_dojo(dojo_id) or koms_internal.is_grand_master())
  with check (koms_internal.is_master_of_dojo(dojo_id) or koms_internal.is_grand_master());

create policy "senior_permissions_read" on public.senior_permissions
  for select to authenticated, koms_api
  using (
    exists (
      select 1 from public.senior_assignments sa
      where sa.id = assignment_id
        and (
          sa.senior_user_id = (select auth.uid())
          or koms_internal.is_master_of_dojo(sa.dojo_id)
          or koms_internal.is_grand_master()
        )
    )
  );

create policy "senior_permissions_master_manage" on public.senior_permissions
  for all to authenticated, koms_api
  using (
    exists (
      select 1 from public.senior_assignments sa
      where sa.id = assignment_id
        and (koms_internal.is_master_of_dojo(sa.dojo_id) or koms_internal.is_grand_master())
    )
  )
  with check (
    exists (
      select 1 from public.senior_assignments sa
      where sa.id = assignment_id
        and (koms_internal.is_master_of_dojo(sa.dojo_id) or koms_internal.is_grand_master())
    )
  );

-- ============================================================================
-- APPLICATIONS
-- ============================================================================
create policy "student_apps_insert_self" on public.student_applications
  for insert to authenticated, koms_api
  with check (applicant_user_id = (select auth.uid()) or applicant_user_id is null);

create policy "student_apps_read" on public.student_applications
  for select to authenticated, koms_api
  using (
    applicant_user_id = (select auth.uid())
    or koms_internal.is_master_of_dojo(dojo_id)
    or koms_internal.is_grand_master()
  );

create policy "student_apps_update_master" on public.student_applications
  for update to authenticated, koms_api
  using (koms_internal.is_master_of_dojo(dojo_id) or koms_internal.is_grand_master())
  with check (koms_internal.is_master_of_dojo(dojo_id) or koms_internal.is_grand_master());

create policy "master_apps_read" on public.master_applications
  for select to authenticated, koms_api
  using (applicant_user_id = (select auth.uid()) or koms_internal.is_grand_master());

create policy "master_apps_insert_self" on public.master_applications
  for insert to authenticated, koms_api
  with check (applicant_user_id = (select auth.uid()));

create policy "master_apps_gm_update" on public.master_applications
  for update to authenticated, koms_api
  using (koms_internal.is_grand_master())
  with check (koms_internal.is_grand_master());

create policy "dojo_apps_read" on public.dojo_applications
  for select to authenticated, koms_api
  using (applicant_user_id = (select auth.uid()) or koms_internal.is_grand_master());

create policy "dojo_apps_insert" on public.dojo_applications
  for insert to authenticated, koms_api
  with check (applicant_user_id = (select auth.uid()) or applicant_user_id is null);

create policy "dojo_apps_gm_update" on public.dojo_applications
  for update to authenticated, koms_api
  using (koms_internal.is_grand_master())
  with check (koms_internal.is_grand_master());

-- ============================================================================
-- STUDENTS & GUARDIANS
-- ============================================================================
create policy "student_profiles_read" on public.student_profiles
  for select to authenticated, koms_api
  using (
    user_id = (select auth.uid())
    or koms_internal.is_grand_master()
    or koms_internal.is_master_of_dojo(dojo_id)
    or koms_internal.has_senior_permission(dojo_id, 'STUDENT_VIEW')
  );

create policy "student_profiles_master_write" on public.student_profiles
  for all to authenticated, koms_api
  using (koms_internal.is_master_of_dojo(dojo_id) or koms_internal.is_grand_master())
  with check (koms_internal.is_master_of_dojo(dojo_id) or koms_internal.is_grand_master());

create policy "student_guardians_read" on public.student_guardians
  for select to authenticated, koms_api
  using (
    koms_internal.is_student_self(student_id)
    or koms_internal.is_grand_master()
    or koms_internal.is_master_of_dojo(dojo_id)
  );

create policy "student_guardians_write" on public.student_guardians
  for all to authenticated, koms_api
  using (koms_internal.is_master_of_dojo(dojo_id) or koms_internal.is_grand_master())
  with check (koms_internal.is_master_of_dojo(dojo_id) or koms_internal.is_grand_master());

-- ============================================================================
-- ATTENDANCE & QR PASS NONCES
-- ============================================================================
create policy "attendance_sessions_read" on public.attendance_sessions
  for select to authenticated, koms_api
  using (
    koms_internal.is_grand_master()
    or koms_internal.is_master_of_dojo(dojo_id)
    or koms_internal.has_senior_permission(dojo_id, 'ATTENDANCE_VIEW')
    or koms_internal.has_senior_permission(dojo_id, 'ATTENDANCE_MARK')
    or exists (select 1 from public.student_profiles sp where sp.dojo_id = public.attendance_sessions.dojo_id and sp.user_id = (select auth.uid()))
  );

create policy "attendance_sessions_write" on public.attendance_sessions
  for all to authenticated, koms_api
  using (koms_internal.is_master_of_dojo(dojo_id) or koms_internal.has_senior_permission(dojo_id, 'ATTENDANCE_MARK'))
  with check (koms_internal.is_master_of_dojo(dojo_id) or koms_internal.has_senior_permission(dojo_id, 'ATTENDANCE_MARK'));

create policy "attendance_records_read" on public.attendance_records
  for select to authenticated, koms_api
  using (
    koms_internal.is_student_self(student_id)
    or koms_internal.is_grand_master()
    or koms_internal.is_master_of_dojo(dojo_id)
    or koms_internal.has_senior_permission(dojo_id, 'ATTENDANCE_VIEW')
  );

create policy "attendance_records_write" on public.attendance_records
  for insert to authenticated, koms_api
  with check (koms_internal.is_master_of_dojo(dojo_id) or koms_internal.has_senior_permission(dojo_id, 'ATTENDANCE_MARK'));

create policy "attendance_records_master_update" on public.attendance_records
  for update to authenticated, koms_api
  using (koms_internal.is_master_of_dojo(dojo_id))
  with check (koms_internal.is_master_of_dojo(dojo_id));

create policy "attendance_corrections_read_append" on public.attendance_corrections
  for select to authenticated, koms_api
  using (koms_internal.is_master_of_dojo(dojo_id) or koms_internal.is_grand_master());

create policy "attendance_corrections_insert" on public.attendance_corrections
  for insert to authenticated, koms_api
  with check (koms_internal.is_master_of_dojo(dojo_id));

create policy "qr_nonces_scoped" on public.qr_pass_nonces
  for all to authenticated, koms_api
  using (
    koms_internal.is_student_self(student_id)
    or koms_internal.is_master_of_dojo(dojo_id)
    or koms_internal.has_senior_permission(dojo_id, 'ATTENDANCE_MARK')
  )
  with check (
    koms_internal.is_student_self(student_id)
    or koms_internal.is_master_of_dojo(dojo_id)
    or koms_internal.has_senior_permission(dojo_id, 'ATTENDANCE_MARK')
  );

-- ============================================================================
-- FEES (NEVER accessible to Seniors by default)
-- ============================================================================
create policy "fee_structures_read" on public.fee_structures
  for select to authenticated, koms_api
  using (
    koms_internal.is_grand_master()
    or koms_internal.is_master_of_dojo(dojo_id)
    or exists (select 1 from public.student_profiles sp where sp.dojo_id = public.fee_structures.dojo_id and sp.user_id = (select auth.uid()))
  );

create policy "fee_structures_master_write" on public.fee_structures
  for all to authenticated, koms_api
  using (koms_internal.is_master_of_dojo(dojo_id))
  with check (koms_internal.is_master_of_dojo(dojo_id));

create policy "fee_records_read" on public.student_fee_records
  for select to authenticated, koms_api
  using (
    koms_internal.is_student_self(student_id)
    or koms_internal.is_grand_master()
    or koms_internal.is_master_of_dojo(dojo_id)
  );

create policy "fee_records_master_write" on public.student_fee_records
  for all to authenticated, koms_api
  using (koms_internal.is_master_of_dojo(dojo_id))
  with check (koms_internal.is_master_of_dojo(dojo_id));

create policy "fee_record_events_read" on public.fee_record_events
  for select to authenticated, koms_api
  using (
    koms_internal.is_grand_master()
    or koms_internal.is_master_of_dojo(dojo_id)
    or exists (select 1 from public.student_fee_records sfr where sfr.id = fee_record_id and koms_internal.is_student_self(sfr.student_id))
  );

create policy "fee_record_events_insert" on public.fee_record_events
  for insert to authenticated, koms_api
  with check (koms_internal.is_master_of_dojo(dojo_id));

-- ============================================================================
-- GRADING, TOURNAMENTS, EVENTS, ACHIEVEMENTS, CERTIFICATES
-- ============================================================================
create policy "grading_assessments_read" on public.grading_assessments
  for select to authenticated, koms_api
  using (koms_internal.is_student_self(student_id) or koms_internal.is_master_of_dojo(dojo_id) or koms_internal.is_grand_master());

create policy "grading_assessments_master_write" on public.grading_assessments
  for all to authenticated, koms_api
  using (koms_internal.is_master_of_dojo(dojo_id))
  with check (koms_internal.is_master_of_dojo(dojo_id));

create policy "belt_promo_read" on public.belt_promotion_requests
  for select to authenticated, koms_api
  using (koms_internal.is_student_self(student_id) or koms_internal.is_master_of_dojo(dojo_id) or koms_internal.is_grand_master());

create policy "belt_promo_insert_master" on public.belt_promotion_requests
  for insert to authenticated, koms_api
  with check (koms_internal.is_master_of_dojo(dojo_id));

create policy "belt_promo_update_gm" on public.belt_promotion_requests
  for update to authenticated, koms_api
  using (koms_internal.is_grand_master())
  with check (koms_internal.is_grand_master());

create policy "belt_history_read" on public.student_belt_history
  for select to authenticated, koms_api
  using (koms_internal.is_student_self(student_id) or koms_internal.is_master_of_dojo(dojo_id) or koms_internal.is_grand_master());

create policy "belt_history_insert_gm" on public.student_belt_history
  for insert to authenticated, koms_api
  with check (koms_internal.is_grand_master());

create policy "tournaments_public_read" on public.tournaments
  for select to anon, authenticated, koms_api
  using (is_public = true or koms_internal.is_active_user());

create policy "tournaments_gm_manage" on public.tournaments
  for all to authenticated, koms_api
  using (koms_internal.is_grand_master())
  with check (koms_internal.is_grand_master());

create policy "tournament_cats_read" on public.tournament_categories for select to anon, authenticated, koms_api using (true);
create policy "tournament_cats_gm_manage" on public.tournament_categories
  for all to authenticated, koms_api
  using (koms_internal.is_grand_master())
  with check (koms_internal.is_grand_master());

create policy "tournament_reg_read" on public.tournament_registrations
  for select to authenticated, koms_api
  using (koms_internal.is_student_self(student_id) or koms_internal.is_master_of_dojo(dojo_id) or koms_internal.is_grand_master());

create policy "tournament_reg_insert" on public.tournament_registrations
  for insert to authenticated, koms_api
  with check (koms_internal.is_student_self(student_id) or koms_internal.is_master_of_dojo(dojo_id));

create policy "tournament_reg_gm_update" on public.tournament_registrations
  for update to authenticated, koms_api
  using (koms_internal.is_grand_master())
  with check (koms_internal.is_grand_master());

create policy "tournament_results_read" on public.tournament_results
  for select to authenticated, koms_api
  using (koms_internal.is_student_self(student_id) or koms_internal.is_master_of_dojo(dojo_id) or koms_internal.is_grand_master());

create policy "tournament_results_gm_manage" on public.tournament_results
  for all to authenticated, koms_api
  using (koms_internal.is_grand_master())
  with check (koms_internal.is_grand_master());

create policy "events_public_read" on public.events
  for select to anon, authenticated, koms_api
  using (is_public = true or koms_internal.is_grand_master() or (dojo_id is not null and (koms_internal.is_master_of_dojo(dojo_id) or koms_internal.has_senior_permission(dojo_id, 'EVENT_VIEW'))));

create policy "events_manage" on public.events
  for all to authenticated, koms_api
  using (koms_internal.is_grand_master() or (dojo_id is not null and koms_internal.is_master_of_dojo(dojo_id)))
  with check (koms_internal.is_grand_master() or (dojo_id is not null and koms_internal.is_master_of_dojo(dojo_id)));

create policy "event_reg_read" on public.event_registrations
  for select to authenticated, koms_api
  using (koms_internal.is_student_self(student_id) or koms_internal.is_master_of_dojo(dojo_id) or koms_internal.is_grand_master());

create policy "event_reg_insert" on public.event_registrations
  for insert to authenticated, koms_api
  with check (koms_internal.is_student_self(student_id) or koms_internal.is_master_of_dojo(dojo_id));

create policy "achievements_read" on public.achievements
  for select to authenticated, koms_api
  using (koms_internal.is_student_self(student_id) or koms_internal.is_master_of_dojo(dojo_id) or koms_internal.is_grand_master());

create policy "achievements_manage" on public.achievements
  for all to authenticated, koms_api
  using (koms_internal.is_master_of_dojo(dojo_id) or koms_internal.is_grand_master())
  with check (koms_internal.is_master_of_dojo(dojo_id) or koms_internal.is_grand_master());

create policy "certificates_read" on public.certificates
  for select to authenticated, koms_api
  using (koms_internal.is_student_self(student_id) or koms_internal.is_master_of_dojo(dojo_id) or koms_internal.is_grand_master());

create policy "certificates_manage" on public.certificates
  for all to authenticated, koms_api
  using (koms_internal.is_master_of_dojo(dojo_id) or koms_internal.is_grand_master())
  with check (koms_internal.is_master_of_dojo(dojo_id) or koms_internal.is_grand_master());

-- ============================================================================
-- ANNOUNCEMENTS, NOTIFICATIONS, DEVICE TOKENS, MEDIA, AUDIT LOGS
-- ============================================================================
create policy "announcements_public_read" on public.announcements
  for select to anon, authenticated, koms_api
  using (
    status = 'PUBLISHED'
    and exists (select 1 from public.announcement_targets t where t.announcement_id = id and t.target_type = 'PUBLIC')
  );

create policy "announcements_auth_read" on public.announcements
  for select to authenticated, koms_api
  using (
    koms_internal.is_grand_master()
    or (dojo_id is not null and koms_internal.is_master_of_dojo(dojo_id))
    or (
      status = 'PUBLISHED'
      and exists (
        select 1 from public.announcement_targets t
        where t.announcement_id = id
          and (
            t.target_type in ('ALL', 'PUBLIC')
            or (t.target_type = 'DOJO' and (
              koms_internal.is_master_of_dojo(t.target_dojo_id)
              or koms_internal.has_senior_permission(t.target_dojo_id, 'ANNOUNCEMENT_VIEW')
              or exists (select 1 from public.student_profiles sp where sp.dojo_id = t.target_dojo_id and sp.user_id = (select auth.uid()))
            ))
            or (t.target_type = 'ROLE' and exists (
              select 1 from public.user_role_assignments ura where ura.user_id = (select auth.uid()) and ura.role = t.target_role and ura.is_active
            ))
          )
      )
    )
  );

create policy "announcements_manage" on public.announcements
  for all to authenticated, koms_api
  using (koms_internal.is_grand_master() or (dojo_id is not null and koms_internal.is_master_of_dojo(dojo_id)))
  with check (koms_internal.is_grand_master() or (dojo_id is not null and koms_internal.is_master_of_dojo(dojo_id)));

create policy "announcement_targets_read" on public.announcement_targets for select to anon, authenticated, koms_api using (true);
create policy "announcement_targets_manage" on public.announcement_targets
  for all to authenticated, koms_api
  using (
    exists (
      select 1 from public.announcements a
      where a.id = announcement_id
        and (koms_internal.is_grand_master() or (a.dojo_id is not null and koms_internal.is_master_of_dojo(a.dojo_id)))
    )
  )
  with check (
    exists (
      select 1 from public.announcements a
      where a.id = announcement_id
        and (koms_internal.is_grand_master() or (a.dojo_id is not null and koms_internal.is_master_of_dojo(a.dojo_id)))
    )
  );

create policy "notifications_self_read" on public.notifications
  for select to authenticated, koms_api
  using (user_id = (select auth.uid()));

create policy "notifications_self_update" on public.notifications
  for update to authenticated, koms_api
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "notifications_insert" on public.notifications
  for insert to authenticated, koms_api
  with check (koms_internal.is_active_user());

create policy "device_tokens_self" on public.device_tokens
  for all to authenticated, koms_api
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "media_assets_read" on public.media_assets
  for select to authenticated, koms_api
  using (
    is_public = true
    or uploaded_by = (select auth.uid())
    or koms_internal.is_grand_master()
    or (dojo_id is not null and koms_internal.is_master_of_dojo(dojo_id))
  );

create policy "media_assets_insert" on public.media_assets
  for insert to authenticated, koms_api
  with check (uploaded_by = (select auth.uid()) and koms_internal.is_active_user());

-- Append-only audit logs: only Grand Master reads; active API requests append
create policy "audit_logs_gm_read" on public.audit_logs
  for select to authenticated, koms_api
  using (koms_internal.is_grand_master());

create policy "audit_logs_insert" on public.audit_logs
  for insert to authenticated, koms_api
  with check (actor_user_id = (select auth.uid()) or actor_user_id is null);
