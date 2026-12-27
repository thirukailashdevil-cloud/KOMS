-- KOMS Schema Migration 0001
-- Complete relational schema for Grand Master, Master, Senior (delegated), Student, and Public/Common portals.
-- Currency: exact integer paise (BIGINT). Timestamps: UTC timestamptz (display Asia/Kolkata).

create extension if not exists "pgcrypto";

create schema if not exists koms_internal;

-- ============================================================================
-- ENUMS
-- ============================================================================
create type public.account_status as enum (
  'PENDING_VERIFICATION',
  'PENDING_APPROVAL',
  'ACTIVE',
  'SUSPENDED',
  'REJECTED',
  'INACTIVE'
);

create type public.koms_role as enum (
  'GRAND_MASTER',
  'MASTER',
  'SENIOR',
  'STUDENT'
);

create type public.senior_permission_key as enum (
  'STUDENT_VIEW',
  'ATTENDANCE_VIEW',
  'ATTENDANCE_MARK',
  'EVENT_VIEW',
  'ANNOUNCEMENT_VIEW'
);

create type public.dojo_status as enum (
  'PENDING',
  'ACTIVE',
  'SUSPENDED',
  'REJECTED'
);

create type public.application_status as enum (
  'PENDING',
  'CORRECTION_REQUESTED',
  'APPROVED',
  'REJECTED'
);

create type public.attendance_status as enum (
  'PRESENT',
  'LATE',
  'ABSENT',
  'EXCUSED'
);

create type public.fee_status as enum (
  'DUE',
  'PARTIAL',
  'PAID',
  'OVERDUE',
  'WAIVED'
);

create type public.announcement_status as enum (
  'DRAFT',
  'PUBLISHED',
  'ARCHIVED'
);

create type public.audience_target_type as enum (
  'ALL',
  'PUBLIC',
  'ROLE',
  'DOJO'
);

create type public.registration_status as enum (
  'SUBMITTED',
  'SHORTLISTED',
  'SELECTED',
  'REJECTED',
  'WITHDRAWN'
);

-- ============================================================================
-- CORE ORGANISATION & IDENTITY
-- ============================================================================
create table public.organisations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  short_name text not null default 'KOMS',
  tradition_summary text not null default '',
  dojo_kun jsonb not null default '[]'::jsonb,
  timezone text not null default 'Asia/Kolkata',
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  phone text,
  alternate_phone text,
  whatsapp text,
  date_of_birth date, -- Profile data ONLY, never used as credential
  gender text,
  blood_group text,
  address text,
  avatar_storage_path text,
  account_status public.account_status not null default 'PENDING_VERIFICATION',
  bio text,
  years_experience integer check (years_experience is null or years_experience >= 0),
  trained_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_user_profiles_status on public.user_profiles (account_status);

-- ============================================================================
-- DOJOS & ASSIGNMENTS
-- ============================================================================
create table public.dojos (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete restrict,
  code text not null unique,
  name text not null,
  address text not null,
  city text not null default 'Chennai',
  state text not null default 'Tamil Nadu',
  postal_code text,
  phone text,
  email text,
  description text not null default '',
  training_days text not null default '',
  training_time text not null default '',
  status public.dojo_status not null default 'PENDING',
  is_public boolean not null default false,
  banner_storage_path text,
  created_by uuid references public.user_profiles(id),
  updated_by uuid references public.user_profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_dojo_public_only_when_active check (not is_public or status = 'ACTIVE')
);

create index idx_dojos_org_status on public.dojos (organisation_id, status);

create table public.user_role_assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  role public.koms_role not null,
  dojo_id uuid references public.dojos(id) on delete cascade,
  is_active boolean not null default true,
  assigned_by uuid references public.user_profiles(id),
  assigned_at timestamptz not null default now(),
  revoked_at timestamptz,
  constraint chk_role_scope check (
    (role = 'GRAND_MASTER' and dojo_id is null)
    or (role in ('MASTER', 'SENIOR', 'STUDENT') and dojo_id is not null)
  )
);

create unique index uq_active_global_role
  on public.user_role_assignments (user_id, role)
  where is_active and dojo_id is null;

create unique index uq_active_dojo_role
  on public.user_role_assignments (user_id, role, dojo_id)
  where is_active and dojo_id is not null;

create index idx_role_assignments_user_active on public.user_role_assignments (user_id, is_active);
create index idx_role_assignments_dojo_role on public.user_role_assignments (dojo_id, role) where is_active;

create table public.dojo_master_assignments (
  id uuid primary key default gen_random_uuid(),
  dojo_id uuid not null references public.dojos(id) on delete cascade,
  master_user_id uuid not null references public.user_profiles(id) on delete cascade,
  is_primary boolean not null default true,
  is_active boolean not null default true,
  assigned_by uuid references public.user_profiles(id),
  assigned_at timestamptz not null default now(),
  ended_at timestamptz
);

create unique index uq_active_master_dojo
  on public.dojo_master_assignments (dojo_id, master_user_id)
  where is_active;

create index idx_master_assignments_user on public.dojo_master_assignments (master_user_id, is_active);

create table public.senior_assignments (
  id uuid primary key default gen_random_uuid(),
  dojo_id uuid not null references public.dojos(id) on delete cascade,
  senior_user_id uuid not null references public.user_profiles(id) on delete cascade,
  assigned_by_master_id uuid not null references public.user_profiles(id),
  responsibilities text not null default '',
  is_active boolean not null default true,
  assigned_at timestamptz not null default now(),
  revoked_at timestamptz
);

create unique index uq_active_senior_dojo
  on public.senior_assignments (dojo_id, senior_user_id)
  where is_active;

create index idx_senior_assignments_user on public.senior_assignments (senior_user_id, is_active);
create index idx_senior_assignments_dojo on public.senior_assignments (dojo_id, is_active);

-- No rows = ZERO permissions (strict least-privilege default)
create table public.senior_permissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.senior_assignments(id) on delete cascade,
  permission_key public.senior_permission_key not null,
  granted_by uuid not null references public.user_profiles(id),
  granted_at timestamptz not null default now(),
  unique (assignment_id, permission_key)
);

-- ============================================================================
-- APPLICATIONS & APPROVAL WORKFLOWS
-- ============================================================================
create table public.dojo_applications (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete restrict,
  applicant_user_id uuid references public.user_profiles(id) on delete set null,
  proposed_name text not null,
  address text not null,
  city text not null default 'Chennai',
  description text not null default '',
  training_days text not null default '',
  training_time text not null default '',
  proposed_master_name text not null,
  contact_phone text not null,
  contact_email text not null,
  status public.application_status not null default 'PENDING',
  review_notes text,
  reviewed_by uuid references public.user_profiles(id),
  reviewed_at timestamptz,
  created_dojo_id uuid references public.dojos(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_dojo_apps_status on public.dojo_applications (status, created_at desc);

create table public.master_applications (
  id uuid primary key default gen_random_uuid(),
  applicant_user_id uuid not null references public.user_profiles(id) on delete cascade,
  requested_dojo_id uuid not null references public.dojos(id) on delete restrict,
  full_name text not null,
  phone text not null,
  years_experience integer not null default 0 check (years_experience >= 0),
  trained_by text,
  qualifications text,
  status public.application_status not null default 'PENDING',
  review_notes text,
  reviewed_by uuid references public.user_profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_master_apps_status on public.master_applications (status, created_at desc);

create table public.student_applications (
  id uuid primary key default gen_random_uuid(),
  applicant_user_id uuid references public.user_profiles(id) on delete set null,
  dojo_id uuid not null references public.dojos(id) on delete restrict,
  full_name text not null,
  email text not null,
  phone text not null,
  date_of_birth date,
  gender text,
  guardian_name text,
  guardian_phone text,
  address text,
  notes text,
  status public.application_status not null default 'PENDING',
  review_notes text,
  reviewed_by uuid references public.user_profiles(id),
  reviewed_at timestamptz,
  created_student_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_student_apps_dojo_status on public.student_applications (dojo_id, status, created_at desc);

-- ============================================================================
-- BELT SYSTEM
-- ============================================================================
create table public.belt_levels (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete restrict,
  rank_order integer not null,
  kyu_dan_label text not null,
  belt_name text not null,
  japanese_name text,
  color_hex text not null,
  text_color_hex text not null default '#FFFFFF',
  min_tenure_months integer not null default 3 check (min_tenure_months >= 0),
  syllabus_summary text not null default '',
  requirements jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organisation_id, rank_order)
);

-- ============================================================================
-- STUDENTS & GUARDIANS
-- ============================================================================
create table public.student_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.user_profiles(id) on delete cascade,
  dojo_id uuid not null references public.dojos(id) on delete restrict,
  assigned_master_id uuid references public.user_profiles(id),
  member_id text not null unique,
  current_belt_id uuid references public.belt_levels(id),
  joining_date date not null default current_date,
  status public.account_status not null default 'ACTIVE',
  created_by uuid references public.user_profiles(id),
  updated_by uuid references public.user_profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_student_profiles_dojo_status on public.student_profiles (dojo_id, status);
create index idx_student_profiles_master on public.student_profiles (assigned_master_id);

create table public.student_guardians (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.student_profiles(id) on delete cascade,
  dojo_id uuid not null references public.dojos(id) on delete cascade,
  father_name text,
  mother_name text,
  guardian_name text,
  relationship text,
  primary_phone text not null,
  alternate_phone text,
  emergency_contact text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_student_guardians_student on public.student_guardians (student_id);
create index idx_student_guardians_dojo on public.student_guardians (dojo_id);

-- ============================================================================
-- ATTENDANCE & QR PASS NONCES
-- ============================================================================
create table public.attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  dojo_id uuid not null references public.dojos(id) on delete cascade,
  title text not null,
  session_date date not null,
  start_time text not null,
  end_time text not null,
  level_label text not null default 'All Ranks',
  instructor_name text not null,
  notes text,
  created_by uuid not null references public.user_profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_attendance_sessions_dojo_date on public.attendance_sessions (dojo_id, session_date desc);

create table public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.attendance_sessions(id) on delete cascade,
  student_id uuid not null references public.student_profiles(id) on delete cascade,
  dojo_id uuid not null references public.dojos(id) on delete cascade,
  status public.attendance_status not null,
  notes text,
  idempotency_key text unique,
  source text not null default 'MANUAL', -- MANUAL | QR_SCAN | OFFLINE_SYNC
  recorded_by uuid not null references public.user_profiles(id),
  recorded_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, student_id)
);

create index idx_attendance_records_dojo_student on public.attendance_records (dojo_id, student_id, recorded_at desc);
create index idx_attendance_records_student on public.attendance_records (student_id, recorded_at desc);

-- Append-only history for attendance edits
create table public.attendance_corrections (
  id uuid primary key default gen_random_uuid(),
  attendance_record_id uuid not null references public.attendance_records(id) on delete cascade,
  dojo_id uuid not null references public.dojos(id) on delete cascade,
  previous_status public.attendance_status not null,
  new_status public.attendance_status not null,
  reason text not null,
  corrected_by uuid not null references public.user_profiles(id),
  corrected_at timestamptz not null default now()
);

-- Replay protection for short-lived signed QR student passes
create table public.qr_pass_nonces (
  id uuid primary key default gen_random_uuid(),
  nonce text not null unique,
  student_id uuid not null references public.student_profiles(id) on delete cascade,
  dojo_id uuid not null references public.dojos(id) on delete cascade,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  consumed_by uuid references public.user_profiles(id),
  created_at timestamptz not null default now()
);

create index idx_qr_nonces_expiry on public.qr_pass_nonces (expires_at);

-- ============================================================================
-- FEES (ADMINISTRATIVE RECORD TRACKING ONLY — NO PAYMENT GATEWAY)
-- ============================================================================
create table public.fee_structures (
  id uuid primary key default gen_random_uuid(),
  dojo_id uuid not null references public.dojos(id) on delete cascade,
  label text not null,
  fee_type text not null, -- ENTRANCE | MONTHLY | QUARTERLY | GRADING | TOURNAMENT
  amount_paise bigint not null check (amount_paise >= 0),
  due_cycle text not null default 'ONE_TIME',
  is_active boolean not null default true,
  created_by uuid references public.user_profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_fee_structures_dojo on public.fee_structures (dojo_id, is_active);

create table public.student_fee_records (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.student_profiles(id) on delete cascade,
  dojo_id uuid not null references public.dojos(id) on delete cascade,
  fee_structure_id uuid references public.fee_structures(id) on delete set null,
  label text not null,
  amount_paise bigint not null check (amount_paise >= 0),
  paid_amount_paise bigint not null default 0 check (paid_amount_paise >= 0),
  due_date date not null,
  paid_date date,
  status public.fee_status not null default 'DUE',
  receipt_no text unique,
  notes text,
  recorded_by uuid not null references public.user_profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_paid_lte_amount check (paid_amount_paise <= amount_paise)
);

create index idx_fee_records_dojo_status on public.student_fee_records (dojo_id, status, due_date);
create index idx_fee_records_student on public.student_fee_records (student_id, due_date desc);

-- Append-only history for fee status/record changes
create table public.fee_record_events (
  id uuid primary key default gen_random_uuid(),
  fee_record_id uuid not null references public.student_fee_records(id) on delete cascade,
  dojo_id uuid not null references public.dojos(id) on delete cascade,
  previous_status public.fee_status,
  new_status public.fee_status not null,
  previous_paid_paise bigint not null default 0,
  new_paid_paise bigint not null,
  notes text,
  recorded_by uuid not null references public.user_profiles(id),
  recorded_at timestamptz not null default now()
);

-- ============================================================================
-- GRADING & BELT PROMOTION HISTORY
-- ============================================================================
create table public.grading_assessments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.student_profiles(id) on delete cascade,
  dojo_id uuid not null references public.dojos(id) on delete cascade,
  target_belt_id uuid not null references public.belt_levels(id),
  examiner_user_id uuid not null references public.user_profiles(id),
  assessment_date date not null,
  kata_score integer check (kata_score is null or (kata_score between 0 and 100)),
  kumite_score integer check (kumite_score is null or (kumite_score between 0 and 100)),
  kihon_score integer check (kihon_score is null or (kihon_score between 0 and 100)),
  is_eligible boolean not null default false,
  notes text,
  created_at timestamptz not null default now()
);

create table public.belt_promotion_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.student_profiles(id) on delete cascade,
  dojo_id uuid not null references public.dojos(id) on delete cascade,
  assessment_id uuid references public.grading_assessments(id) on delete set null,
  from_belt_id uuid references public.belt_levels(id),
  to_belt_id uuid not null references public.belt_levels(id),
  requested_by uuid not null references public.user_profiles(id),
  status public.application_status not null default 'PENDING',
  review_notes text,
  reviewed_by uuid references public.user_profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_belt_promo_dojo_status on public.belt_promotion_requests (dojo_id, status);

-- Append-only awarded rank history
create table public.student_belt_history (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.student_profiles(id) on delete cascade,
  dojo_id uuid not null references public.dojos(id) on delete cascade,
  belt_level_id uuid not null references public.belt_levels(id),
  awarded_date date not null,
  approved_by uuid not null references public.user_profiles(id),
  certificate_id uuid,
  notes text,
  created_at timestamptz not null default now()
);

create index idx_student_belt_history_student on public.student_belt_history (student_id, awarded_date desc);

-- ============================================================================
-- TOURNAMENTS, EVENTS, ACHIEVEMENTS, CERTIFICATES
-- ============================================================================
create table public.tournaments (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete restrict,
  title text not null,
  description text not null default '',
  venue text not null,
  start_date date not null,
  end_date date not null,
  registration_deadline date,
  rules text,
  is_public boolean not null default true,
  status text not null default 'UPCOMING', -- UPCOMING | OPEN | ONGOING | COMPLETED | CANCELLED
  created_by uuid not null references public.user_profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tournament_categories (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  name text not null, -- Kata | Kumite | Kobudo
  age_group text,
  belt_range text,
  unique (tournament_id, name, age_group)
);

create table public.tournament_registrations (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  category_id uuid references public.tournament_categories(id) on delete set null,
  student_id uuid not null references public.student_profiles(id) on delete cascade,
  dojo_id uuid not null references public.dojos(id) on delete cascade,
  submitted_by uuid not null references public.user_profiles(id),
  status public.registration_status not null default 'SUBMITTED',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tournament_id, student_id, category_id)
);

create index idx_tournament_reg_dojo on public.tournament_registrations (dojo_id, status);

create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.student_profiles(id) on delete cascade,
  dojo_id uuid not null references public.dojos(id) on delete cascade,
  title text not null,
  certificate_type text not null, -- BELT_GRADING | TOURNAMENT | ACHIEVEMENT
  issued_date date not null,
  storage_path text, -- Private Supabase Storage path only
  issued_by uuid not null references public.user_profiles(id),
  created_at timestamptz not null default now()
);

create table public.tournament_results (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null unique references public.tournament_registrations(id) on delete cascade,
  student_id uuid not null references public.student_profiles(id) on delete cascade,
  dojo_id uuid not null references public.dojos(id) on delete cascade,
  position text not null, -- GOLD | SILVER | BRONZE | PARTICIPANT
  score text,
  certificate_id uuid references public.certificates(id) on delete set null,
  recorded_by uuid not null references public.user_profiles(id),
  recorded_at timestamptz not null default now()
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete restrict,
  dojo_id uuid references public.dojos(id) on delete cascade,
  title text not null,
  description text not null default '',
  event_date date not null,
  location text not null,
  eligibility text not null default 'All Registered Students',
  is_public boolean not null default true,
  banner_storage_path text,
  created_by uuid not null references public.user_profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_events_date on public.events (event_date desc);

create table public.event_registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  student_id uuid not null references public.student_profiles(id) on delete cascade,
  dojo_id uuid not null references public.dojos(id) on delete cascade,
  status text not null default 'REGISTERED',
  created_at timestamptz not null default now(),
  unique (event_id, student_id)
);

create table public.achievements (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.student_profiles(id) on delete cascade,
  dojo_id uuid not null references public.dojos(id) on delete cascade,
  title text not null,
  category text not null default 'GENERAL',
  description text not null default '',
  awarded_date date not null,
  certificate_id uuid references public.certificates(id) on delete set null,
  awarded_by uuid not null references public.user_profiles(id),
  created_at timestamptz not null default now()
);

create index idx_achievements_student on public.achievements (student_id, awarded_date desc);

-- ============================================================================
-- ANNOUNCEMENTS, NOTIFICATIONS, DEVICE TOKENS, MEDIA, AUDIT LOGS
-- ============================================================================
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete restrict,
  dojo_id uuid references public.dojos(id) on delete cascade,
  title text not null,
  body text not null,
  category text not null default 'GENERAL',
  status public.announcement_status not null default 'DRAFT',
  author_id uuid not null references public.user_profiles(id),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_announcements_status on public.announcements (status, published_at desc);

create table public.announcement_targets (
  id uuid primary key default gen_random_uuid(),
  announcement_id uuid not null references public.announcements(id) on delete cascade,
  target_type public.audience_target_type not null,
  target_role public.koms_role,
  target_dojo_id uuid references public.dojos(id) on delete cascade
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  title text not null,
  body text not null,
  category text not null default 'SYSTEM',
  reference_type text,
  reference_id uuid,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index idx_notifications_user_unread on public.notifications (user_id, is_read, created_at desc);

create table public.device_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  token text not null unique,
  platform text not null default 'ANDROID',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  bucket_name text not null,
  object_path text not null unique,
  owner_type text not null, -- AVATAR | DOJO_MEDIA | CERTIFICATE | DOCUMENT | GALLERY
  owner_id uuid,
  dojo_id uuid references public.dojos(id) on delete cascade,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 5242880),
  is_public boolean not null default false,
  uploaded_by uuid not null references public.user_profiles(id),
  created_at timestamptz not null default now()
);

-- Append-only security & business audit log
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references public.user_profiles(id) on delete set null,
  actor_role public.koms_role,
  dojo_scope_id uuid references public.dojos(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index idx_audit_logs_created on public.audit_logs (created_at desc);
create index idx_audit_logs_actor on public.audit_logs (actor_user_id, created_at desc);
create index idx_audit_logs_dojo on public.audit_logs (dojo_scope_id, created_at desc);

-- Automatically maintain updated_at on mutable tables
create or replace function koms_internal.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_orgs_updated before update on public.organisations for each row execute function koms_internal.set_updated_at();
create trigger trg_profiles_updated before update on public.user_profiles for each row execute function koms_internal.set_updated_at();
create trigger trg_dojos_updated before update on public.dojos for each row execute function koms_internal.set_updated_at();
create trigger trg_students_updated before update on public.student_profiles for each row execute function koms_internal.set_updated_at();
create trigger trg_fees_updated before update on public.student_fee_records for each row execute function koms_internal.set_updated_at();
create trigger trg_sessions_updated before update on public.attendance_sessions for each row execute function koms_internal.set_updated_at();
create trigger trg_att_records_updated before update on public.attendance_records for each row execute function koms_internal.set_updated_at();
create trigger trg_announcements_updated before update on public.announcements for each row execute function koms_internal.set_updated_at();
