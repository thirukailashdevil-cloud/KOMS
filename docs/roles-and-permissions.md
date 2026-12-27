# KOMS Roles and Permissions

## Roles

| Role | Scope | Default Privileges |
|---|---|---|
| `GRAND_MASTER` | Organisation-wide | Network governance, approvals, aggregates; individual student sensitive drill-down is audited. |
| `MASTER` | Single active assigned `dojo_id` | Full dojo-scoped management of own dojo, students, requests, attendance, manual fees, grading requests, seniors, reports. |
| `SENIOR` | Single active assigned `dojo_id` | **Zero permissions by default.** Access strictly granted per-key by assigning Master. |
| `STUDENT` | Self (`student_profiles.user_id = auth.uid()`) | Read/edit permitted own profile fields; read own dojo info, attendance, fees, belt progress, tournaments, events, announcements, notifications, short-lived QR pass. |

## Account Statuses

- `PENDING_VERIFICATION` — Email not yet verified; cannot access protected routes.
- `PENDING_APPROVAL` — Application awaiting Grand Master / Master approval.
- `ACTIVE` — Permitted to enter assigned portal.
- `SUSPENDED` — Temporarily blocked from protected endpoints (403).
- `REJECTED` — Application rejected.
- `INACTIVE` — Deactivated.

## Granular Senior Permission Keys

- `STUDENT_VIEW` — Read student list/basic profile inside assigned dojo.
- `ATTENDANCE_VIEW` — Read class sessions and attendance inside assigned dojo.
- `ATTENDANCE_MARK` — Create sessions/mark attendance and scan signed QR passes inside assigned dojo.
- `EVENT_VIEW` — View dojo events.
- `ANNOUNCEMENT_VIEW` — View dojo announcements.

Privileges **never** granted automatically to Seniors: fee records, profile editing, application approvals, grading promotions, exports, or managing other Seniors.

## Authorization Enforcement Layers

1. **Supabase Auth JWT Verification:** Render validates Bearer access token via JWKS (RS256/ES256) or Supabase Auth `/auth/v1/user` verification (when HS256). Never trusts editable `user_metadata`.
2. **Account Status Guard:** Rejects any account not in `ACTIVE` status (except `/api/v1/me` and public/application endpoints).
3. **Role & Permission Guard:** Reads active roles & permissions from PostgreSQL (`user_role_assignments`, `senior_assignments`, `senior_permissions`).
4. **Dojo & Self Scope Guard:** Server derives `dojo_id` / `student_id` from active DB assignment; client IDs are cross-checked against scope and return `403`/`404` on mismatch.
5. **PostgreSQL RLS:** Backend runs as restricted `koms_api` role (`NOBYPASSRLS`) and sets transaction-local `request.jwt.claim.sub` inside every authenticated transaction.
6. **Audit Logging:** Writes append-only `audit_logs` entry for approvals, role changes, permission changes, fee mutations, attendance edits, belt awards, sensitive Grand Master student drill-downs, and exports.
