# ASI SVPCET — Login & Authentication System Audit Report

**Project:** Analytics Society of India (ASI) – SVPCET Student Chapter  
**Phase:** Phase 1 — Complete Project Audit (Read-Only Inspection)  
**Date:** 2026-12-27  
**Inspected Files:** `backend/index.js`, `backend/package.json`, `backend/.env.example`, `frontend/index.html`, `frontend/src/main.js`, `frontend/src/state.js`, `frontend/src/pages/join.js`, `frontend/src/pages/admin.js`

---

## 1. Existing Authentication Functionality
- **Stack Verified:** Node.js (ESM), Express `^5.1.0`, `better-sqlite3` `^12.2.0` (SQLite with `WAL` mode and `foreign_keys = ON`), built-in `node:crypto`, `multer ^2.5.0`, `cors ^2.8.6`, Vanilla JS + Vite frontend (`credentials: "include"`).
- **Endpoints Present:**
  - `GET /api/session`
  - `POST /api/login`
  - `POST /api/logout`
  - `POST /api/signup`

## 2. Existing Admin Login Functionality
- Admin account is bootstrapped/synchronized at server startup using `ADMIN_USERNAME` (3–32 chars) and `ADMIN_PASSWORD` (>= 12 chars) from `backend/.env`.
- If the admin password in `.env` changes, `backend/index.js` re-hashes it, updates `users.password_hash`, and invalidates existing admin sessions.
- Admin authenticates via `POST /api/login` and is redirected to `#admin` in `frontend/src/main.js`.

## 3. Existing Normal User Login Functionality
- Normal users register via `POST /api/signup` with 12 validated profile fields and receive `role = 'member'` and `payment_status = 'pending'`.
- Normal users authenticate via `POST /api/login`.
- **Gap:** `POST /api/login` currently queries `WHERE username = ? COLLATE NOCASE` only — users cannot log in using their **email address**.
- **Gap:** Normal users have no dedicated profile endpoint or `#profile` page to view their own profile and membership status after login.

## 4. Existing Session Implementation
- `createSession(userId, response)` generates a 32-byte `randomBytes(32).toString("base64url")` token, stores its SHA-256 hex digest in `sessions(token_hash, user_id, expires_at)` with an 8-hour TTL, and sets the `asi_session` cookie (`HttpOnly; SameSite=Lax; Path=/; Max-Age=28800`, plus `; Secure` when `NODE_ENV === "production"`).
- `POST /api/logout` deletes `token_hash` from `sessions` and clears `asi_session`.
- **Gap:** `POST /api/login` does not invalidate a pre-existing `asi_session` token from the same client before issuing a new session (session rotation).
- **Gap:** `COOKIE_SECURE` environment override is not yet supported alongside `NODE_ENV === "production"`.

## 5. Existing Password Hashing Implementation
- Uses `node:crypto.scrypt` (`N: 32768, r: 8, p: 1, maxmem: 64MB`) with a 16-byte random hex salt (`salt:hexKey`).
- Uses `crypto.timingSafeEqual` for verification and runs `verifyPassword` against a pre-generated `dummyPasswordHash` when a username does not exist to prevent timing-based user enumeration.
- Password hashes are never returned in API responses or logged. **Preserved as-is.**

## 6. Existing Role Management
- SQLite `users.role` enforces `CHECK (role IN ('admin', 'member'))`.
- Public signup (`POST /api/signup`) hardcodes `role = 'member'` and ignores any client-supplied role.
- Note: Existing records and frontend use `'member'` for normal users; preserving `'member'` in SQLite avoids breaking existing data while enforcing strict RBAC separation between `'admin'` and `'member'`.

## 7. Existing Protected Routes
- `requireAuth` validates `asi_session` against `sessions JOIN users` where `expires_at > Date.now()` and returns `401` if missing/expired.
- `requireAdmin` checks `request.user?.role === "admin"` and returns `403` otherwise.
- Protected admin routes: `PATCH /api/footer-settings`, `GET /api/admin/members`, `PATCH /api/admin/members/:id/payment`, `POST/PATCH/DELETE /api/committee*`, `/api/train-events*`, `/api/journal-events*`, `/api/events*`.
- Protected auth route: `POST /api/logout` (`requireAuth`).

## 8. Missing Functionality
1. **Email or Username Login:** `POST /api/login` does not accept `email`.
2. **Normal User Profile Endpoint & UI:** No `GET /api/profile` (or enriched `/api/session`) and no `#profile` view for signed-in members to inspect their own membership & payment status.
3. **Frontend Login UX:** `#loginForm` lacks a show/hide password toggle, loading state during submission, and email/username label.
4. **Frontend Expired-Session Handling:** If a session expires while the app is open, `apiFetch` does not clear stale `state.currentUser` / `state.adminSession` or redirect off protected routes on `401`.
5. **Automated Test Suite:** No `node:test` tests exist.
6. **Environment Config:** `HOST`, `COOKIE_SECURE`, and `SESSION_SECRET` documentation/support missing from `.env.example` / `backend/index.js`.

## 9. Security Vulnerabilities Identified
1. **[High] Global `app.use(cors())` before `/api` origin allowlist (`backend/index.js:394`):** Emits `Access-Control-Allow-Origin: *` globally instead of restricting CORS strictly to `allowedOrigins`.
2. **[Medium] Unbound `app.listen(port)` (`backend/index.js:1447`):** Ignores `HOST` configuration and binds to all network interfaces by default.
3. **[Medium] Unpruned in-memory rate-limit maps (`backend/index.js:369–390`):** `loginAttempts` and `signupAttempts` `Map`s never evict expired entries.
4. **[Low] Missing session rotation on login (`backend/index.js:859–872`):** Logging in while holding an old `asi_session` cookie does not delete the prior session row.

## 10. Files Needing Modification
- `backend/index.js` — Fix `cors()` ordering, support email/username login, add `GET /api/profile`, rotate old session on login, prune rate-limit maps, support `HOST` & `COOKIE_SECURE`, export `app`/`closeDatabase` (or guard `app.listen`) for safe isolated testing.
- `backend/package.json` — Add `"test": "node --test test/*.test.js"` script (no new dependencies).
- `backend/test/auth.test.js` — New `node:test` suite using an isolated temporary SQLite database.
- `backend/.env.example` — Document `HOST`, `PORT`, `NODE_ENV`, `COOKIE_SECURE`, `SESSION_SECRET`, `APP_ORIGINS`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`.
- `frontend/index.html` — Update login modal (email/username label, show/hide password toggle, loading button state) and add `Profile` nav link (hidden when logged out).
- `frontend/src/main.js` — Handle show/hide password, login loading state, post-login redirect (`#admin` for admin, `#profile` for member), `#profile` route, and expired-session handling.
- `frontend/src/pages/profile.js` — New normal-user profile & membership status page.
- `frontend/src/styles/main.css` — Styling for password toggle and profile card.
- `docs/LOGIN_IMPLEMENTATION_REPORT.md` — Final implementation and verification report.
