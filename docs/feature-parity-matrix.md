# KOMS Feature Parity Matrix

Maps the legacy React/Vite reference project and `Koms design.pdf` (14 pages) to native Android Jetpack Compose screens and `/api/v1` endpoints.

| Legacy Web Source | PDF Portal Section | Native Compose Screen | Backend API Group | Status |
|---|---|---|---|---|
| `GeneralHomeScreen.tsx` (Home/Events) | Public / Common UI → Home, Events, Tradition | `PublicHomeScreen`, `PublicEventsScreen`, `TraditionScreen` | `/api/v1/public/home`, `/public/events` | Implemented |
| `GeneralHomeScreen.tsx` (Dojos) | Public / Common UI → Dojos | `PublicDojosScreen`, `PublicDojoDetailScreen` | `/api/v1/public/dojos`, `/public/dojos/:dojoId` | Implemented |
| `GeneralHomeScreen.tsx` (Belts) | Public / Common UI → Training Levels | `PublicTrainingLevelsScreen`, `PublicGalleryScreen` | `/api/v1/public/training-levels`, `/public/gallery` | Implemented |
| `GeneralHomeScreen.tsx` (Login — replaced DOB/hardcoded passwords) | Authentication (all portals) | `LoginScreen`, `RegisterRequestScreen`, `EmailVerificationScreen`, `ForgotPasswordScreen`, `ResetPasswordScreen` | Supabase Auth + `/api/v1/me`, `/applications/*` | Implemented |
| *Missing in web* | Grand Master → Dashboard | `GrandMasterDashboardScreen` | `/api/v1/grand-master/dashboard` | Implemented |
| *Missing in web* | Grand Master → Dojo Management | `GmDojosScreen` | `/api/v1/grand-master/dojos*` | Implemented |
| *Missing in web* | Grand Master → Masters & Instructors | `GmMastersScreen` | `/api/v1/grand-master/master-applications*` | Implemented |
| *Missing in web* | Grand Master → Students (aggregate + audited drill-down) | `GmStudentsScreen` | `/api/v1/grand-master/students*` | Implemented |
| *Missing in web* | Grand Master → Seniors | `GmSeniorsScreen` | `/api/v1/grand-master/seniors` | Implemented |
| *Missing in web* | Grand Master → Grading & Belt System | `GmGradingScreen` | `/api/v1/grand-master/belts*` | Implemented |
| *Missing in web* | Grand Master → Tournaments, Events, Announcements, Public UI, Approvals, Reports, Settings | `GmTournamentsScreen`, `GmEventsScreen`, `GmAnnouncementsScreen`, `GmApprovalsScreen`, `GmReportsScreen`, `GmSettingsScreen` | `/api/v1/grand-master/*` | Implemented |
| `AdminPanel.tsx` (Dashboard) | Master → Dashboard & Profile | `MasterDashboardScreen`, `MasterDojoScreen` | `/api/v1/master/dashboard`, `/master/dojo` | Implemented |
| `AdminPanel.tsx` (Students) | Master → Students & Requests | `MasterStudentsScreen`, `MasterApplicationsScreen` | `/api/v1/master/students`, `/master/applications*` | Implemented |
| `AdminPanel.tsx` (Attendance) | Master → Attendance (own dojo) | `MasterAttendanceScreen` | `/api/v1/master/attendance*` | Implemented |
| `AdminPanel.tsx` (Scanner — replaced predictable token) | Master / Senior → Signed QR Scanner | `QrScannerScreen` (CameraX + ZXing) | `/api/v1/master/attendance/qr-scan`, `/senior/attendance/qr-scan` | Implemented |
| `AdminPanel.tsx` (Fees) | Master → Fees (administrative status only) | `MasterFeesScreen` | `/api/v1/master/fees*` | Implemented |
| `AdminPanel.tsx` (Belts) | Master → Belt Progress & Promotion Requests | `MasterGradingScreen` | `/api/v1/master/grading/*` | Implemented |
| `AdminPanel.tsx` (Schedule / Dojo) | Master → Schedule, Tournaments, Achievements, Seniors, Announcements, Reports | `MasterTournamentsScreen`, `MasterSeniorsScreen`, `MasterReportsScreen` | `/api/v1/master/*` | Implemented |
| *Missing in web* | Senior Delegated Workspace (zero default permissions) | `SeniorDashboardScreen`, `SeniorStudentsScreen`, `SeniorAttendanceScreen` | `/api/v1/senior/*` | Implemented |
| `StudentPanel.tsx` (removed 16-student switcher) | Student → Dashboard, Profile, My Dojo | `StudentDashboardScreen`, `StudentProfileScreen`, `StudentDojoScreen` | `/api/v1/student/dashboard`, `/profile`, `/dojo` | Implemented |
| `StudentPanel.tsx` (Attendance) | Student → Attendance | `StudentAttendanceScreen` | `/api/v1/student/attendance` | Implemented |
| `StudentPanel.tsx` (Fees) | Student → Fees & Receipts (no gateway) | `StudentFeesScreen` | `/api/v1/student/fees` | Implemented |
| `StudentPanel.tsx` (Belt Progress) | Student → Belt Progress | `StudentBeltScreen` | `/api/v1/student/belt-progress` | Implemented |
| `StudentPanel.tsx` (Events/Announcements) | Student → Tournaments, Achievements, Events, Announcements, Notifications, Settings | `StudentTournamentsScreen`, `StudentAchievementsScreen`, `StudentEventsScreen`, `StudentAnnouncementsScreen`, `StudentNotificationsScreen`, `StudentSettingsScreen` | `/api/v1/student/*`, `/common/*` | Implemented |
| `StudentPanel.tsx` (QR Pass) | Student → Signed Short-Lived QR Pass | `StudentQrPassScreen` (ZXing bitmap) | `/api/v1/student/pass` | Implemented |

## Removed / Replaced Legacy Items

- `localStorage` persistence (`komsStore.ts`) → Replaced by Render NestJS API + Supabase PostgreSQL + Room cache.
- Hardcoded admin passwords (`sensei`, `koms2026`, `admin`) → Removed.
- Student DOB-as-password login → Removed. Replaced by Supabase Auth email/password.
- 16-student quick-fill chips and student switcher → Removed.
- `/admin` / `#admin` URL bypass → Removed. Navigation is strictly built from `GET /api/v1/me`.
- `INTEGRATION.md` Neon proposal → Replaced by Supabase PostgreSQL.
- `student data.docx`, `extractedStudents.json`, `devSampleData.ts` (real rows), student photos → Moved to gitignored `_private-local/` and untracked from Git.
