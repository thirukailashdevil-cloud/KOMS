# KOMS Student Panel & Backend / Neon PostgreSQL Integration Guide

The KOMS Student Panel is the primary student portal interface, with the KOMS Admin Panel preserved at `/admin` or `#admin`. This guide documents the file paths, data contracts, and integration points for backend connection, Neon PostgreSQL persistence, authentication, and image storage.

---

## 1. Directory Structure & Architecture Boundaries

```
src/
├── admin/
│   └── AdminPanel.tsx            # Preserved administrative workspace (/admin or #admin)
├── config/
│   └── assets.ts                 # Centralized asset references (Logo, Banners, Fallbacks)
├── data/
│   ├── devSampleData.ts          # Authentic dev preview data for all 16 registered students
│   └── extractedStudents.json    # JSON archive extracted from student data.docx
├── models/
│   └── koms.ts                   # Strict TypeScript domain interfaces shared across app
├── services/
│   ├── apiClient.ts              # Fetch client handling HTTPS baseUrl, credentials, errors
│   ├── komsService.ts            # Typed API contract endpoints (Dashboard, Profile, Fees, etc.)
│   └── imageStorage.ts           # Storage boundary service for Neon PostgreSQL image records
├── student/
│   ├── components/
│   │   ├── Icon.tsx              # Vector icons (Crimson & subtle gold accents)
│   │   └── ManagedImage.tsx      # Configurable image display & upload UI with local preview
│   ├── student.css               # Premium styling (Crimson #B5121B, Near-Black #121212, Gold #C8A951)
│   └── StudentPanel.tsx          # Full Student Portal with 16-student selector & interactive features
└── App.tsx                       # Root routing boundary preserving /admin & student portal
```

---

## 2. Branding & Assets

- **Official Logo**: Configured in `src/config/assets.ts` as `/assets/koms-logo.png` (copied from `app logo.jpeg`).
- **Student Photos**: 16 passport photos extracted from `student data.docx` are located in `/public/assets/students/` (`KOMS-2026-001.jpeg` through `KOMS-2026-016.png`).
- **Image Editing/Upload Component**: Reusable component in `src/student/components/ManagedImage.tsx` providing client-side preview via `URL.createObjectURL()`.
- **Image Storage Service**: Defined in `src/services/imageStorage.ts`.

---

## 3. Neon PostgreSQL Database Schema (Future Integration)

> [!IMPORTANT]
> **Never connect the browser directly to Neon or expose the Neon connection string in client `.env` files.**
> All database access must occur through your authenticated Node.js / Python / Go backend server.

### Suggested Neon Tables:

```sql
-- 1. Students Table
CREATE TABLE students (
    id VARCHAR(64) PRIMARY KEY,
    member_id VARCHAR(32) UNIQUE NOT NULL,
    full_name VARCHAR(128) NOT NULL,
    date_of_birth VARCHAR(32),
    age VARCHAR(16),
    gender VARCHAR(16),
    blood_group VARCHAR(16),
    father_name VARCHAR(128),
    mother_name VARCHAR(128),
    mobile VARCHAR(32) NOT NULL,
    whatsapp VARCHAR(32),
    alternate_phone VARCHAR(32),
    emergency_contact VARCHAR(128),
    address TEXT,
    entrance_fee NUMERIC(10, 2) DEFAULT 1000.00,
    joining_date DATE,
    rank VARCHAR(64) DEFAULT 'White Belt · 10th Kyu',
    status VARCHAR(16) DEFAULT 'active',
    avatar_image_id VARCHAR(64),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Images Table (Stores Metadata & S3/R2 reference or BYTEA)
CREATE TABLE images (
    id VARCHAR(64) PRIMARY KEY,
    owner_type VARCHAR(32) NOT NULL, -- 'student', 'dojo', 'event', 'branding'
    owner_id VARCHAR(64) NOT NULL,
    url TEXT NOT NULL,
    storage_key VARCHAR(255),
    alt_text VARCHAR(255),
    mime_type VARCHAR(64),
    size_bytes INT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Attendance Records Table
CREATE TABLE attendance (
    id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) REFERENCES students(id) ON DELETE CASCADE,
    session_date DATE NOT NULL,
    class_name VARCHAR(128) NOT NULL,
    instructor VARCHAR(128) NOT NULL,
    status VARCHAR(16) CHECK (status IN ('present', 'late', 'absent')),
    recorded_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Fee Records Table
CREATE TABLE fee_records (
    id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) REFERENCES students(id) ON DELETE CASCADE,
    label VARCHAR(255) NOT NULL,
    amount NUMERIC(10, 2) NOT NULL,
    due_date DATE,
    paid_date DATE,
    status VARCHAR(16) CHECK (status IN ('paid', 'due', 'overdue')),
    receipt_no VARCHAR(64),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Belt Progression Table
CREATE TABLE belt_progress (
    student_id VARCHAR(64) PRIMARY KEY REFERENCES students(id) ON DELETE CASCADE,
    current_rank VARCHAR(64) NOT NULL,
    next_rank VARCHAR(64) NOT NULL,
    progress_percent INT DEFAULT 0,
    awarded_date DATE,
    requirements JSONB DEFAULT '[]'::jsonb
);
```

---

## 4. API Endpoints Contract (`src/services/komsService.ts`)

Configure `VITE_KOMS_API_BASE_URL` in `.env`:
```env
VITE_KOMS_API_BASE_URL=https://api.yourdomain.com/v1
```

| Route | Method | Description |
|---|---|---|
| `/student/dashboard` | `GET` | Fetches active student summary, metrics, next class |
| `/student/profile` | `GET`, `PATCH` | Retrieves and updates contact info & photo |
| `/student/dojo` | `GET` | Retrieves dojo information and branch locations |
| `/student/membership` | `GET` | Retrieves plan validity and affiliation status |
| `/student/belt` | `GET`, `PATCH` | Retrieves belt rank syllabus and checklist |
| `/student/attendance`| `GET` | Attendance history log and filter queries |
| `/student/fees` | `GET` | Retrieves entrance fee and tuition payment records |
| `/student/schedule` | `GET` | Weekly timetable and batch syllabus |
| `/student/announcements`| `GET` | Dojo notices and circulars |
| `/student/events` | `GET` | Upcoming championships and Gasshuku seminars |
| `/student/pass` | `GET` | Issues cryptographic QR token for scanner check-in |
| `/student/images/upload`| `POST` | Uploads multipart image binary & writes Neon record |
| `/auth/sign-out` | `POST` | Invalidates session cookie / JWT |

---

## 5. Transitioning from Dev Preview to Live Production

1. In `src/student/StudentPanel.tsx`:
   - Replace `devStudents` and local states with React Query (`useQuery`) or `useEffect` calling `komsApi`.
2. In `src/services/imageStorage.ts`:
   - Implement `upload()` using `FormData` calling `/student/images/upload`.
3. In `src/App.tsx`:
   - When introducing client routing (e.g., React Router), ensure `/admin` remains protected by instructor/admin roles.
