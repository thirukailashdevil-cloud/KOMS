# Assumptions and Open Questions

Per project rules, policy rules absent from `Koms design(1).pdf` are implemented with the safest least-privilege default and recorded here.

## Assumptions Implemented

1. **Senior Default Privileges:** ZERO permissions on assignment. A Master must explicitly toggle individual keys (`STUDENT_VIEW`, `ATTENDANCE_VIEW`, `ATTENDANCE_MARK`, `EVENT_VIEW`, `ANNOUNCEMENT_VIEW`).
2. **Grand Master Student Drill-Down:** Dashboard returns aggregate counts only. Opening an individual student record writes an `audit_logs` entry (`STUDENT_PROFILE_DRILLDOWN`).
3. **Belt Promotion Authority:** Master submits grading assessment & promotion request; Grand Master approves before `student_belt_history` is appended.
4. **Dojo Public Visibility:** Only `ACTIVE` (approved) dojos appear in `/api/v1/public/dojos`. Pending, rejected, or suspended dojos are hidden from public API responses.
5. **Master Assignment Scope:** One active dojo scope is used per request for a Master. Cross-dojo requests return `403 Forbidden`.
6. **Student Multi-Membership:** One active `student_profiles` row per `user_id` (`UNIQUE (user_id)`).
7. **QR Pass Expiry:** Signed QR passes expire after 120 seconds with a single-use server nonce stored in `qr_pass_nonces`.
8. **Currency & Timezone:** All monetary values use integer paise (`BIGINT`). Timestamps are stored in UTC (`timestamptz`) and formatted in `Asia/Kolkata`.
9. **Fee Tracking Only:** No payment gateway, UPI link, checkout, or online payment collection exists.
10. **Android Offline Queue:** Only idempotent attendance marks can be queued offline via WorkManager (`Pending sync`). Approvals, role changes, fee records, grading decisions, and exports require online confirmation.
11. **Database Auth Context & RLS:** Backend sets transaction-local `request.jwt.claim.sub` via `set_config(..., true)` inside Prisma `$transaction` using a dedicated `NOBYPASSRLS` role (`koms_api`).

## Open Questions for Organisation Sign-Off

1. Should Senior instructors ever be permitted to view/add dojo announcements or events, or strictly view-only?
2. Should Masters have authority to publish dojo profile edits directly to the public Dojos screen, or require Grand Master re-approval per edit?
3. Are students allowed to be enrolled in more than one dojo simultaneously?
4. What is the official fee-receipt numbering prefix and financial year format?
5. Should Push Notifications (FCM) be wired to a dedicated Firebase project for development and production separately?
6. Should historical Git commit `ee5ec4e` be purged of legacy student records once the owner confirms a private backup?
