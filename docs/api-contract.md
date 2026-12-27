# KOMS REST API Contract (`/api/v1`)

All endpoints return JSON. Protected endpoints require `Authorization: Bearer <supabase_access_token>`. Interactive OpenAPI documentation is served at `/api/docs`.

## Standard Error Format

```json
{
  "statusCode": 403,
  "error": "Forbidden",
  "message": "Insufficient dojo scope or permission.",
  "timestamp": "2026-12-27T07:00:00.000Z",
  "path": "/api/v1/master/students"
}
```

## Endpoint Groups

- **Health:** `GET /health/live`, `GET /health/ready`
- **Identity:** `GET /me`, `GET /me/permissions`
- **Applications (public/authenticated applicant):**
  - `POST /applications/students`
  - `POST /applications/masters`
  - `POST /applications/dojos`
- **Public Content:**
  - `GET /public/home`
  - `GET /public/dojos`, `GET /public/dojos/:dojoId`
  - `GET /public/events`
  - `GET /public/training-levels`
  - `GET /public/gallery`
- **Grand Master:**
  - `GET /grand-master/dashboard`
  - `GET /grand-master/dojos`, `POST /grand-master/dojos/:dojoId/approve`, `POST /grand-master/dojos/:dojoId/reject`, `POST /grand-master/dojos/:dojoId/status`
  - `GET /grand-master/master-applications`, `POST /grand-master/master-applications/:id/approve`, `POST /grand-master/master-applications/:id/reject`
  - `GET /grand-master/students`, `GET /grand-master/students/:id` (audited drill-down)
  - `GET /grand-master/seniors`
  - `GET /grand-master/approvals`
  - `GET /grand-master/belts`, `POST /grand-master/belt-promotions/:id/approve`
  - `GET /grand-master/tournaments`, `POST /grand-master/tournaments`
  - `GET /grand-master/events`, `POST /grand-master/events`
  - `GET /grand-master/announcements`, `POST /grand-master/announcements`, `POST /grand-master/announcements/:id/publish`
  - `GET /grand-master/reports`
- **Master / Sensei (dojo-scoped):**
  - `GET /master/dashboard`, `GET /master/dojo`, `PATCH /master/dojo`
  - `GET /master/students`
  - `GET /master/applications`, `POST /master/applications/:id/approve`, `POST /master/applications/:id/reject`, `POST /master/applications/:id/request-correction`
  - `GET /master/attendance`, `POST /master/attendance/sessions`, `POST /master/attendance/sessions/:sessionId/records`, `PATCH /master/attendance/records/:recordId`, `POST /master/attendance/qr-scan`
  - `GET /master/fees`, `POST /master/fees/records`
  - `GET /master/seniors`, `POST /master/seniors/:userId/assign`, `PATCH /master/seniors/:assignmentId/permissions`, `DELETE /master/seniors/:assignmentId`
  - `POST /master/grading/promotions`
  - `GET /master/tournaments`, `POST /master/tournaments/:id/registrations`
  - `GET /master/reports`
- **Senior (permission- & dojo-scoped):**
  - `GET /senior/dashboard`
  - `GET /senior/students` (requires `STUDENT_VIEW`)
  - `GET /senior/attendance` (requires `ATTENDANCE_VIEW`)
  - `POST /senior/attendance/sessions/:sessionId/records` (requires `ATTENDANCE_MARK`)
  - `POST /senior/attendance/qr-scan` (requires `ATTENDANCE_MARK`)
- **Student (self-only):**
  - `GET /student/dashboard`
  - `GET /student/profile`, `PATCH /student/profile`
  - `GET /student/dojo`
  - `GET /student/attendance`
  - `GET /student/fees`
  - `GET /student/belt-progress`
  - `GET /student/tournaments`, `POST /student/tournaments/:id/register`
  - `GET /student/achievements`
  - `GET /student/events`
  - `GET /student/announcements`
  - `GET /student/pass` (short-lived HMAC-signed QR token with nonce & expiry)
- **Common / Media:**
  - `GET /common/announcements`, `GET /common/events`, `GET /common/notifications`
  - `POST /common/device-tokens`, `DELETE /common/device-tokens/:id`
  - `POST /media/upload-url` (validates MIME/size/path, returns signed private bucket URL)

## Idempotency

Retryable write endpoints (such as attendance record submissions) accept an optional `Idempotency-Key` header (or `idempotencyKey` field) so WorkManager retries never create duplicate records.
