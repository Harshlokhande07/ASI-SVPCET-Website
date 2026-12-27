# ASI SVPCET — Phase 2: Membership Registration & Approval System Audit

**Project:** Analytics Society of India (ASI) – SVPCET Student Chapter  
**Audit Type:** Read-Only Code & SQLite Database Inspection  
**Date:** 2026-12-27  
**Inspected Files:** `backend/index.js`, `frontend/index.html`, `frontend/src/main.js`, `frontend/src/pages/join.js`, `frontend/src/pages/profile.js`, `frontend/src/pages/admin.js`, `data/asi.sqlite` *(read-only)*

---

## 1. Current Implementation

- **Registration Entry Points:**
  - `#join` (`frontend/src/pages/join.js`) displays a 4-step overview and a **Create Member Account** button that opens `#signupForm` inside `#lm` (`frontend/index.html`).
  - `#loginForm` also links to `#signupForm`.
- **Signup Form Fields (`#signupForm` in `frontend/index.html`):**
  1. `fullName` (required, max 120)
  2. `dob` (`type="date"`, required)
  3. `address` (textarea, required, max 500)
  4. `yearOfStudy` (select: `1st`, `2nd`, `3rd`, `4th`, required)
  5. `college` (required, max 180)
  6. `email` (`type="email"`, required, max 254)
  7. `phone` (`type="tel"`, 10-digit pattern `[0-9]{10}`, required)
  8. `enrollmentNumber` (required, max 64)
  9. `department` (required, max 120)
  10. `whyJoin` (textarea, required, max 2000)
  11. `username` (3–32 chars `[A-Za-z0-9._-]`, required)
  12. `password` & `confirmPassword` (min 12, max 128, live mismatch feedback in `frontend/src/main.js`)
- **Signup Workflow (`POST /api/signup`):**
  - Rate-limited (`10` attempts / `1 hour` per IP).
  - Validates all 12 fields via `memberPayload()`, checks uniqueness of `username`, `email`, and `enrollment_number` (`409` on duplicate), hashes password with `scrypt`, inserts row with `role = 'member'` and `payment_status = 'pending'`, creates an `asi_session` cookie, and redirects to `#home`.
- **Member Profile (`#profile` in `frontend/src/pages/profile.js`):**
  - Authenticated users view their own profile via `GET /api/profile`, including `paymentStatus` badge (`pending`, `paid`, `waived`).
- **Admin Member Management (`#admin` in `frontend/src/pages/admin.js`):**
  - Authenticated admins view all `role = 'member'` rows in a table (`GET /api/admin/members`) and update each member's `paymentStatus` (`pending`, `paid`, `waived`) via `PATCH /api/admin/members/:id/payment`.

---

## 2. Existing APIs

| Method | Endpoint | Auth / RBAC | Purpose |
|---|---|---|---|
| `POST` | `/api/signup` | Public (Rate-limited 10/hr) | Register new member (`role='member'`, `payment_status='pending'`) |
| `GET` | `/api/profile` | `requireAuth` | Fetch authenticated user's own profile & `paymentStatus` |
| `GET` | `/api/admin/members` | `requireAuth` + `requireAdmin` | List all `role = 'member'` registrations |
| `PATCH` | `/api/admin/members/:id/payment` | `requireAuth` + `requireAdmin` | Update member `paymentStatus` (`pending`, `paid`, `waived`) |

---

## 3. Existing Database Structure (`data/asi.sqlite`)

- **Tables Present (9):** `users`, `sessions`, `train_events`, `journal_events`, `gallery_albums`, `gallery_photos`, `committee_members`, `footer_settings`, `site_content_seeds`.
- **Indexes Present:** `sessions_expiry` (`sessions`), `gallery_album_identity` (`gallery_albums`), plus 3 SQLite auto-indexes on `users` for `UNIQUE` constraints (`username`, `email`, `enrollment_number`).
- **`users` Table Schema (16 columns):**
  - `id` (`INTEGER PRIMARY KEY`)
  - `username` (`TEXT NOT NULL COLLATE NOCASE UNIQUE`)
  - `email` (`TEXT COLLATE NOCASE UNIQUE`)
  - `password_hash` (`TEXT NOT NULL`)
  - `role` (`TEXT NOT NULL CHECK (role IN ('admin', 'member'))`)
  - `full_name`, `dob`, `address`, `year_of_study`, `college`, `phone`, `enrollment_number` (`COLLATE NOCASE UNIQUE`), `department`, `why_join` (`TEXT`)
  - `payment_status` (`TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'waived'))`)
  - `created_at` (`TEXT NOT NULL`)
- **Current Record Counts & Integrity Check:**
  - `admin` rows: `4` (`payment_status = 'pending'`)
  - `member` rows: `2` (`id: 4` with `payment_status: 'paid'`, `year_of_study: '2nd'`; `id: 6` with `payment_status: 'pending'`, `year_of_study: '2nd'`)
  - Both existing member records have non-empty `email`, `enrollment_number`, `phone`, and `why_join`. No orphan or malformed member rows observed.

---

## 4. Completed Features

- 12-field student registration form with client + server validation.
- Duplicate `username`, `email`, and `enrollment_number` prevention (`409 Conflict` + `COLLATE NOCASE UNIQUE`).
- Server-enforced `role = 'member'` on public signup.
- Admin member list table with age calculation and `paymentStatus` dropdown (`pending`, `paid`, `waived`).
- Member self-service `#profile` page showing membership details and payment status.
- Strict `requireAuth` + `requireAdmin` RBAC separation.

---

## 5. Missing Features

1. **Application Approval / Rejection Workflow:** No `application_status` (`pending` / `approved` / `rejected`) exists; `users` only tracks `payment_status`.
2. **Reviewer Audit Metadata:** No `reviewed_by`, `reviewed_at`, or `review_notes` columns to record which admin approved/rejected an application and when.
3. **Unique Membership ID Generation:** No `membership_id` column or generator (e.g., `ASI-SVPCET-YYYY-XXXX`) exists, even though `#join` step 4 mentions *"Receive your ID and welcome kit"*.
4. **Admin Search, Filtering & Summary Stats:** `#admin` renders a raw table with no search box, status filter (`pending`/`approved`/`rejected`/`paid`), summary counters, or CSV export.
5. **Student <-> Admin Status Connection:** `#profile` only shows `paymentStatus`, not whether the committee has verified/approved the application or assigned a Membership ID. After signup, `doSignup` redirects to `#home` instead of `#profile`.

---

## 6. Security Issues & Data Integrity Notes

1. **Unbounded `dob` Lower Bound (`backend/index.js:784`):** `memberPayload()` checks `birthDate <= new Date()` but does not enforce a reasonable minimum/maximum student age (e.g., 15–100), allowing dates like `1900-01-01` or `2026-01-01`.
2. **Missing Explicit Member ID Validation on `PATCH /api/admin/members/:id/payment` (`backend/index.js:953`):** `Number(request.params.id)` is not checked with `Number.isInteger(id) && id > 0` before running SQLite `UPDATE`.
3. **Admin Payment Update Allows Modifying Unapproved Applications:** Currently payment status can be marked `paid` without any application approval state.
4. **No Admin Action Audit Trail:** Payment/approval changes overwrite a single column without recording who made the change or when.

---

## 7. Duplicate Functionality to Avoid

- Do **not** create a separate `members` table — `users` already holds all member profile fields and links cleanly to `sessions`.
- Do **not** create a second signup/registration form — reuse `#signupForm` and `POST /api/signup`.
- Do **not** replace `payment_status` (`pending` / `paid` / `waived`) — keep it separate from `application_status`.

---

## 8. Recommended Database Changes (Additive, Non-Destructive)

Add backward-compatible columns to `users` via `ALTER TABLE` startup checks (preserving all existing rows):
- `application_status TEXT NOT NULL DEFAULT 'pending' CHECK (application_status IN ('pending', 'approved', 'rejected'))`
- `membership_id TEXT COLLATE NOCASE UNIQUE` *(generated when approved, e.g., `ASI-2026-0004`)*
- `reviewed_by INTEGER REFERENCES users(id)`
- `reviewed_at TEXT`
- `review_notes TEXT DEFAULT ''`

---

## 9. Recommended API Changes (Backward-Compatible)

- **`GET /api/admin/members`:** Include `applicationStatus`, `membershipId`, `reviewedBy`, `reviewedAt`, `reviewNotes` (plus optional `?status=` / `?q=` query filters).
- **`PATCH /api/admin/members/:id/status` (New):** Admin-only endpoint to approve/reject an application (`applicationStatus`: `'approved'` | `'rejected'` | `'pending'`, optional `reviewNotes`). Auto-generates unique `membershipId` on first approval and records `reviewed_by = request.user.id` and `reviewed_at`.
- **`GET /api/profile` & `GET /api/session`:** Include `applicationStatus`, `membershipId`, and `reviewNotes` so students see their real-time verification status and ID.
- **Keep `PATCH /api/admin/members/:id/payment` unchanged** for full backward compatibility.

---

## 10. Frontend Changes Required

1. **`frontend/src/pages/admin.js`:** Add summary stats cards (Total, Pending Review, Approved, Paid), search + status filter bar, Application Status (`Pending` / `Approved` / `Rejected`) + Membership ID column, Approve/Reject actions with optional notes, and safe CSV export.
2. **`frontend/src/pages/profile.js`:** Display **Application Status** badge (`Pending Review`, `Approved`, `Rejected`), **Membership ID** (when issued), and committee review notes alongside `Payment Status`.
3. **`frontend/src/main.js`:** Redirect newly signed-up members in `doSignup()` to `#profile` (instead of `#home`) so they immediately see their pending application status.

---

## 11. Step-by-Step Implementation Milestones

1. **Milestone 1 — Additive DB Migration & Validation:** Add `application_status`, `membership_id`, `reviewed_by`, `reviewed_at`, `review_notes` columns to `users` safely in `backend/index.js`; tighten `dob` age range and `:id` integer validation.
2. **Milestone 2 — Approval & Membership ID APIs:** Implement `PATCH /api/admin/members/:id/status`, Membership ID generator, and expose new fields in `/api/admin/members`, `/api/profile`, and `/api/session`.
3. **Milestone 3 — Admin & Member UI:** Update `admin.js` (stats, search/filter, approve/reject, Membership ID, CSV export), `profile.js` (status + Membership ID), and `main.js` (`doSignup` redirect to `#profile`).
4. **Milestone 4 — Automated Tests & Verification:** Add `node:test` coverage for approval/rejection, Membership ID uniqueness, reviewer audit fields, RBAC (`403` for members), and regression checks on existing endpoints + `vite build`.

---

## 12. Testing Strategy

- Use `backend/test/auth.test.js` (or a new `backend/test/membership.test.js`) with an isolated `os.tmpdir()` SQLite DB.
- Verify:
  - New signups start with `applicationStatus = 'pending'`, `paymentStatus = 'pending'`, `membershipId = null`.
  - Admin approval generates a unique `membershipId`, sets `reviewedBy` & `reviewedAt`.
  - Re-approving preserves the existing `membershipId` (idempotent).
  - Admin rejection sets `applicationStatus = 'rejected'` with `reviewNotes` and does not issue an ID.
  - Members receive `403` on `PATCH /api/admin/members/:id/status` and can see their own updated status/ID on `GET /api/profile`.
  - Existing member records remain intact after migration.

---

## Final Readiness Matrix

| Component / Capability | Status |
|---|---|
| Membership registration form & 12-field validation | **ALREADY IMPLEMENTED** |
| Duplicate username / email / enrollment prevention | **ALREADY IMPLEMENTED** |
| Member `users` table & `scrypt` / RBAC boundary | **ALREADY IMPLEMENTED** |
| Admin member listing & manual `paymentStatus` updates | **ALREADY IMPLEMENTED** |
| Member `#profile` page & `GET /api/profile` | **PARTIALLY IMPLEMENTED** *(missing application status & Membership ID)* |
| Student <-> Admin workflow connection | **PARTIALLY IMPLEMENTED** *(payment connected; approval & post-signup `#profile` redirect missing)* |
| Application approval / rejection (`Pending` / `Approved` / `Rejected`) | **NOT IMPLEMENTED** |
| Reviewer audit fields (`reviewed_by`, `reviewed_at`) | **NOT IMPLEMENTED** |
| Unique Membership ID generation (`membership_id`) | **NOT IMPLEMENTED** |
| Admin stats, search/filter, and CSV export | **NOT IMPLEMENTED** |
| `dob` age-range bounds & `:id` param integer validation | **NEEDS FIXING** |
