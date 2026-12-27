# KOMS Architecture

## Overview

**KOMS (Karate Organisation Management System)** is a multi-portal native Android application backed by a Render-hosted NestJS REST API and Supabase (PostgreSQL, Auth, Private Storage).

```text
┌─────────────────────────────┐
│  Native Android App (Kotlin)│  Jetpack Compose + Material 3 + Hilt
│  com.koms.app               │  Room Cache + WorkManager + CameraX/ZXing
│  • Public/Common            │  Encrypted Session Storage (Android Keystore)
│  • Grand Master Portal      │
│  • Master / Sensei Portal   │
│  • Senior Delegated Portal  │
│  • Student Portal (self)    │
└──────────────┬──────────────┘
               │ HTTPS + Authorization: Bearer <Supabase JWT>
               ▼
┌─────────────────────────────┐
│  NestJS REST API (/api/v1)  │  Hosted on Render (binds 0.0.0.0:$PORT)
│  • JWT Verification (JWKS)  │  Guards: Auth -> AccountStatus -> Role -> Scope
│  • DTO Validation + Helmet  │  Prisma ORM + Transaction-Local RLS Context
│  • Rate Limiting + Audit    │  Swagger / OpenAPI at /api/docs
│  • Signed QR Pass Engine    │
└──────────────┬──────────────┘
               │ Restricted DB Role (NOBYPASSRLS)
               ▼
┌─────────────────────────────┐
│  Supabase                   │
│  • PostgreSQL (RLS enabled) │  All timestamps UTC (display Asia/Kolkata)
│  • Supabase Auth            │  Money in exact integer paise (BIGINT)
│  • Private Storage Buckets  │  avatars, dojo-media, certificates, documents
└─────────────────────────────┘
```

## Non-Negotiable Boundaries

1. **No WebView / Capacitor / PWA wrapper.** Every screen is native Jetpack Compose.
2. **Backend is final authority.** UI route hiding is UX only; every API call enforces verified JWT, active account status, role, explicit permission keys, and dojo/student scope.
3. **No direct database access from Android.** No service-role keys, DB passwords, or JWT signing secrets exist in the APK or Git.
4. **No online payment gateway.** Fee management is strictly administrative status/record tracking in integer paise (`BIGINT`).
5. **No hardcoded credentials or real student PII in Git/APK.**
6. **Single-source identity.** `auth.users.id` is the root identity mapped 1:1 to `user_profiles.id`. Client-provided `student_id` or `dojo_id` values are never trusted as proof of ownership.

## Repository Layout

```text
KOMS/
├── android/                  # Native Android Studio project (Kotlin/Compose)
├── backend/api/              # NestJS + Prisma REST API deployed to Render
├── supabase/
│   ├── migrations/           # Versioned SQL schema, indexes, RLS policies
│   ├── seed/                 # Safe reference data (organisation, belt levels)
│   └── tests/                # Automated SQL/RLS allow/deny tests
├── legacy-web-reference/     # Sanitised React/Vite source for migration reference
├── docs/                     # Architecture, schema, RBAC, API, deployment docs
└── .github/workflows/        # CI build, test, and secret-hygiene checks
```
