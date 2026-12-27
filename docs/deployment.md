# KOMS Deployment Guide (Supabase + Render + Android)

## 1. Supabase Setup

1. Create a dedicated Supabase project (choose a region close to India / Render service, e.g., Singapore `ap-southeast-1` or Mumbai `ap-south-1`).
2. Enable Email/Password auth in **Authentication → Providers → Email**.
3. Configure redirect URLs for password reset / email verification deep links: `koms://auth/callback`, `koms://auth/reset-password`.
4. Run migrations from `supabase/migrations/` in order using `supabase db push` or SQL Editor.
5. Run `supabase/seed/001_reference_seed.sql` (organisation record + belt hierarchy only — zero student PII).
6. Run RLS verification tests with `supabase test db` (from `supabase/tests/rls_tests.sql`).
7. Create **private** Storage buckets: `avatars`, `dojo-media`, `certificates`, `documents` (Public = OFF).
8. Create a restricted login role `koms_api` (`NOBYPASSRLS`) with minimum required grants for the Render API. Configure backups before importing production records.

## 2. Render Web Service Setup (`backend/api`)

Deploy `backend/api` as a Render Web Service (see `render.yaml` at repo root):

- **Root Directory:** `backend/api`
- **Build Command:** `npm ci && npx prisma generate && npm run build`
- **Start Command:** `npx prisma migrate deploy && npm run start:prod`
- **Health Check Path:** `/api/v1/health/ready`
- **Binding:** `0.0.0.0` on `process.env.PORT`

Required Render environment variables (enter ONLY in Render Dashboard, never commit):

```text
NODE_ENV=production
DATABASE_URL=<restricted koms_api PostgreSQL connection string>
DIRECT_URL=<migration connection string used only by prisma migrate deploy>
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_PUBLISHABLE_KEY=<supabase publishable/anon key>
SUPABASE_JWKS_URL=https://<project-ref>.supabase.co/auth/v1/.well-known/jwks.json
SUPABASE_ISSUER=https://<project-ref>.supabase.co/auth/v1
SUPABASE_SERVICE_ROLE_KEY=<optional; server-only for signed storage URLs>
QR_PASS_SIGNING_SECRET=<32+ byte random server secret for signed QR passes>
CORS_ORIGINS=<comma-separated explicit HTTPS origins>
FCM_SERVICE_ACCOUNT_JSON=<optional; server-only Firebase credentials>
```

> Note: Free Render instances sleep after inactivity. Verify cold-start latency or upgrade to an always-on instance before production launch.

## 3. Android App Build & Release

Configure API endpoint via Gradle property or `local.properties` (never hardcode secrets):

```properties
KOMS_API_BASE_URL=https://<your-render-service>.onrender.com/api/v1
KOMS_SUPABASE_URL=https://<project-ref>.supabase.co
KOMS_SUPABASE_PUBLISHABLE_KEY=<publishable-key-only>
```

Build and install debug APK to the paired phone:

```powershell
cd android
.\gradlew.bat :app:installDebug
adb shell monkey -p com.koms.app 1
```

For production release AAB, configure a private upload keystore outside Git and sign via CI or local Gradle properties.
