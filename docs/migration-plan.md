# KOMS Migration Plan

## Moving from Legacy Web Prototype to Native Android + Render + Supabase

1. **Quarantine Sensitive Local Files**
   - `student data.docx`, `extractedStudents.json`, `devSampleData.ts` (containing real rows), `public/assets/students/`, and `public/students/` were moved to gitignored `_private-local/`.
   - **Action for repo owner:** Because commit `ee5ec4e` (prior push) included those files, keep the GitHub repository **Private** and optionally run `git filter-repo` if you wish to scrub historical commits.
2. **Controlled Import Process (Authorised Only)**
   - Never import demo/test identities as live users.
   - Build an audited CLI import script run by an authorised administrator against staging first.
   - Map real students to verified email accounts (or temporary onboarding invites with email verification — **never** date-of-birth passwords).
   - Upload approved student photos only to private Supabase Storage (`avatars/<dojo_id>/<student_id>.jpg`), storing only the object path in `media_assets`.
3. **Database Cutover**
   - Validate schema + RLS tests in staging (`supabase test db`).
   - Enable automated daily backups and test restore.
   - Update Android `BuildConfig.KOMS_API_BASE_URL` to the production HTTPS Render endpoint.
