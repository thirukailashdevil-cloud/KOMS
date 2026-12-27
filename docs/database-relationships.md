# KOMS Database Relationships

## Core Rules

- UUID primary keys on all tables.
- Timestamps stored in UTC (`timestamptz`); display/reporting uses `Asia/Kolkata`.
- Currency stored as exact integer paise (`BIGINT`). No floats or payment-gateway fields.
- Append-only history for `student_belt_history`, `fee_record_events`, `attendance_corrections`, and `audit_logs`.
- Row-Level Security (RLS) enabled on **every** application table. Default broad grants revoked from `anon` and `authenticated`.

## Hierarchy

```text
organisations (1)
 └── dojos (N)
      ├── dojo_master_assignments (active Master per dojo)
      ├── senior_assignments (N) ──► senior_permissions (0..N; default NONE)
      ├── student_profiles (N) ──► student_guardians (N)
      ├── attendance_sessions (N) ──► attendance_records (unique session_id, student_id)
      ├── fee_structures (N) & student_fee_records (N) ──► fee_record_events (append-only)
      ├── grading_assessments (N) & belt_promotion_requests (N) ──► student_belt_history (append-only)
      └── dojo_applications / student_applications / master_applications
```

## Key Foreign Keys & Uniqueness

| Table | Key Constraint |
|---|---|
| `user_profiles` | `id` PK references `auth.users(id)` ON DELETE CASCADE |
| `user_role_assignments` | `UNIQUE (user_id, role, dojo_id)` (using partial indexes for global vs dojo scope) |
| `student_profiles` | `user_id` UNIQUE (one active student profile per account); `member_id` UNIQUE |
| `dojo_master_assignments` | Partial unique index for active assignment per `(dojo_id, user_id)` |
| `senior_assignments` | `UNIQUE (dojo_id, user_id)` when active |
| `senior_permissions` | `UNIQUE (assignment_id, permission_key)` |
| `attendance_records` | `UNIQUE (session_id, student_id)` — prevents duplicate marks |
| `qr_pass_nonces` | `nonce` UNIQUE — enforces replay protection for signed QR scans |
| `student_fee_records` | `amount_paise >= 0`, `paid_amount_paise >= 0 AND paid_amount_paise <= amount_paise` |
| `audit_logs` | Append-only (UPDATE/DELETE disallowed for normal app role) |

See `supabase/migrations/20261227000001_koms_schema.sql` and `backend/api/prisma/schema.prisma` for exact column definitions.
