# ASI SVPCET — Login & Authentication System Implementation Report

**Project:** Analytics Society of India (ASI) – SVPCET Student Chapter  
**Date:** 2026-12-27  
**Deliverables:** `docs/LOGIN_AUTHENTICATION_AUDIT.md`, `docs/LOGIN_IMPLEMENTATION_REPORT.md`

---

## 1. Initial Project Findings
- Inspected `backend/index.js`, `backend/package.json`, `backend/.env.example`, `frontend/index.html`, `frontend/src/main.js`, `frontend/src/state.js`, and `frontend/src/pages/*`.
- Verified the existing stack uses **Node.js ESM**, **Express 5**, **SQLite (`better-sqlite3`)**, built-in **`node:crypto` `scrypt`**, **opaque SHA-256 hashed sessions in SQLite** with **`HttpOnly; SameSite=Lax` cookies**, **Multer**, and **Vanilla JS + Vite**.
- Identified 4 security/config gaps (global permissive `cors()`, unused `HOST` binding, unpruned rate-limit maps, missing session rotation on login) and 4 functional gaps (no email login, no normal-user profile endpoint/page, no password visibility toggle or loading state in login UI, no automated test suite).

## 2. Existing Features Preserved
- SQLite database schema (`users`, `sessions`, `train_events`, `journal_events`, `gallery_albums`, `gallery_photos`, `committee_members`, `footer_settings`, `site_content_seeds`) and all existing records.
- `users.role` values (`'admin'`, `'member'`) and existing `payment_status` workflow (`pending`, `paid`, `waived`).
- `scrypt` (`N=32768, r=8, p=1`) + 16-byte random salt + `timingSafeEqual` + `dummyPasswordHash` timing-attack mitigation.
- All existing APIs (`/api/health`, `/api/session`, `/api/login`, `/api/logout`, `/api/signup`, `/api/admin/members*`, `/api/committee*`, `/api/train-events*`, `/api/journal-events*`, `/api/events*`, `/api/footer-settings`).
- `credentials: "include"` frontend fetch behavior and all 5 CSS themes.

## 3. New Features Implemented
- **Email or Username Login (`POST /api/login`):** Users can sign in with either their registered `username` or `email` (case-insensitive).
- **Normal User Profile Endpoint (`GET /api/profile`):** Authenticated endpoint returning only the signed-in user's own profile and membership/payment status.
- **Session Rotation on Login:** Any prior `asi_session` cookie token sent during login is deleted from `sessions` before issuing a fresh session.
- **Frontend Member Profile Page (`#profile`):** New `frontend/src/pages/profile.js` + `My Profile` nav link for signed-in members.
- **Login UX Enhancements:** `Username or Email` input label, Show/Hide password toggle button (`togglePasswordVisibility`), and `"Signing in..."` loading state on submit.
- **Expired Session Handling:** `401` on `/api/profile` dispatches `asi:session-expired`, clears client auth state, redirects off protected routes, and prompts login.
- **Automated Test Suite (`node:test`):** Added `backend/test/auth.test.js` using an isolated temporary SQLite database.

## 4. Modified Files
- `backend/index.js`
- `backend/package.json`
- `backend/.env.example`
- `backend/test/auth.test.js` *(new)*
- `frontend/index.html`
- `frontend/src/main.js`
- `frontend/src/state.js`
- `frontend/src/pages/profile.js` *(new)*
- `frontend/src/styles/main.css`
- `docs/LOGIN_AUTHENTICATION_AUDIT.md` *(new)*
- `docs/LOGIN_IMPLEMENTATION_REPORT.md` *(new)*

## 5. Database Changes and Migrations
- **Zero destructive migrations:** Existing SQLite tables and records remain untouched.
- `GET /api/session` and `POST /api/login` queries now select existing columns (`email`, `full_name`, `payment_status`) already present in `users`.

## 6. API Endpoints and Request/Response Formats
- **`POST /api/login`** — Body: `{ username, password }` (`username` accepts username or email). Returns `200 { user: { id, username, email, fullName, role, paymentStatus } }`, `400`, `401`, or `429`.
- **`GET /api/session`** — Returns `200 { user: { id, username, email, fullName, role, paymentStatus } | null }`.
- **`GET /api/profile`** — Auth required (`asi_session`). Returns `200 { profile: { id, username, email, fullName, dob, address, yearOfStudy, college, phone, enrollmentNumber, department, whyJoin, role, paymentStatus, createdAt } }` or `401`.
- **`POST /api/logout`** — Auth required. Deletes session row and clears `asi_session` cookie (`200 { ok: true }`).
- **`POST /api/signup`** — Public registration (`role` forced to `'member'`). Returns `201 { user: { id, username, email, fullName, role, paymentStatus } }`.

## 7. Security Improvements
1. Removed global permissive `app.use(cors())`; `/api` CORS is now enforced exclusively by the `allowedOrigins` allowlist middleware.
2. Bound `app.listen(PORT, host)` to `HOST` (`127.0.0.1` in dev, `0.0.0.0` in production).
3. Added `COOKIE_SECURE` environment override alongside `NODE_ENV === "production"`.
4. Added expired-entry pruning to `rateLimit()` and env configurability (`LOGIN_RATE_LIMIT`, `LOGIN_RATE_WINDOW_MS`).
5. Added session rotation on `POST /api/login`.

## 8. Admin Authentication Workflow
1. Admin credentials are configured in `backend/.env` (`ADMIN_USERNAME`, `ADMIN_PASSWORD` >= 12 chars).
2. Admin signs in via `#lm` (`POST /api/login`), receives `HttpOnly; SameSite=Lax` `asi_session` cookie, and is redirected to `#admin`.
3. Every admin endpoint enforces `requireAuth` (`401`) followed by `requireAdmin` (`403`).

## 9. Normal User Authentication Workflow
1. Member registers via `#join` / Signup modal (`POST /api/signup`) and receives `role = 'member'`.
2. Member signs in with username or email (`POST /api/login`) and is redirected to `#profile`, where `GET /api/profile` displays only their own record and membership payment status.
3. Member cannot access `/api/admin/*` (`403`).

## 10. Frontend Integration Details
- `frontend/src/state.js` uses `apiFetch` with `credentials: "include"`.
- `frontend/index.html` and `frontend/src/main.js` manage `#loginForm`, `#signupForm`, `#profileNav`, `#adminNav`, password visibility toggling, loading state, and `asi:session-expired` cleanup.

## 11. Automated Test Results
Executed `npm --prefix backend test` (`node --test test/*.test.js`) against an isolated temporary SQLite database:
- **6 / 6 tests passed (`fail 0`):**
  1. Public signup creates a member account (ignoring supplied `role: "admin"`) and hashes password with `scrypt`.
  2. Valid admin login, cookie attributes (`HttpOnly`, `SameSite=Lax`), and admin RBAC (`200` on `/api/admin/members`).
  3. Normal user login with email/username, own `/api/profile` access (`200`), and blocked `/api/admin/members` (`403`).
  4. Session expiration and `POST /api/logout` invalidation (`401` on subsequent `/api/profile`).
  5. Security checks: unauthenticated `401`, disallowed CORS `Origin` `403`, empty input `400`, uniform invalid credentials `401`, and `429` rate limiting after 5 attempts.
  6. Regression checks (`200`) on `/api/health`, `/api/journal-events`, `/api/train-events`, `/api/committee`, `/api/footer-settings`, `/api/events`.
- Executed `npm --prefix frontend run build`: Vite production bundle built cleanly (`dist/` generated in 646ms).

## 12. Remaining Limitations
- In-memory rate limiting (`loginAttempts`, `signupAttempts`) is suitable for a single Node.js instance; multi-instance deployments would need a shared store (e.g., Redis).
- No email/SMTP password-reset flow is implemented yet; admin password updates are done via `backend/.env` + server restart.

## 13. Manual Setup Instructions
1. Copy `backend/.env.example` to `backend/.env`.
2. Set `ADMIN_USERNAME` and a strong `ADMIN_PASSWORD` (12+ characters).
3. Run `npm --prefix backend start` and `npm --prefix frontend run dev` (or `npm --prefix frontend run build` for single-server production hosting).

## 14. Production Deployment Checklist
- Set `NODE_ENV=production` and `COOKIE_SECURE=true` behind HTTPS.
- Set `APP_ORIGINS` to your exact HTTPS origin(s).
- Set a strong `ADMIN_PASSWORD` (>= 12 chars) and `SESSION_SECRET` in `backend/.env`.
- Ensure `data/asi.sqlite` and `data/gallery/` are on persistent storage with regular backups.
