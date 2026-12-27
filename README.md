# KOMS — Karate Organisation Management System

Production-oriented native Android application, NestJS REST API (Render), and Supabase (PostgreSQL + Auth + Private Storage) implementation for **Okinawa Shorin Ryu Karate Do — India**.

## Repository Structure

| Path | Description |
|---|---|
| [`android/`](android/) | Native Kotlin + Jetpack Compose + Material 3 Android app (`com.koms.app`) |
| [`backend/api/`](backend/api/) | NestJS + Prisma REST API (`/api/v1`) deployed to Render |
| [`supabase/`](supabase/) | Versioned SQL migrations, RLS policies, safe reference seed, and SQL/RLS tests |
| [`legacy-web-reference/`](legacy-web-reference/) | Sanitised React/Vite source preserved strictly for migration reference |
| [`docs/`](docs/) | Architecture, parity matrix, schema, RBAC, API contract, deployment, and assumptions |

## Key Security & Architecture Rules

- **Native Android only** (Jetpack Compose, Material 3, Hilt, Room, WorkManager, CameraX + ZXing). No WebView or PWA wrapper.
- **Three portals + delegated Senior + Public/Common:** Grand Master / Super Admin, Master / Sensei (own-dojo scoped), Senior (zero permissions by default), Student (self-only, no switcher).
- **Administrative fee tracking only** in integer paise (`BIGINT`). No payment gateways.
- **No secrets or real student PII in Git or APKs.** Legacy student records remain untracked inside gitignored `_private-local/`.
- **Strict branding palette:** Crimson `#B5121B`, Near-black `#121212`, White `#FFFFFF`, Soft Grey `#F3F4F6`, Gold `#C8A951`.

## Quick Start

- **Documentation:** Start with [`docs/architecture.md`](docs/architecture.md) and [`docs/deployment.md`](docs/deployment.md).
- **Backend API:**
  ```bash
  cd backend/api
  cp .env.example .env
  npm ci
  npx prisma generate
  npm run build
  npm test
  ```
- **Android App:**
  ```powershell
  cd android
  .\gradlew.bat :app:testDebugUnitTest :app:installDebug
  adb shell monkey -p com.koms.app 1
  ```
