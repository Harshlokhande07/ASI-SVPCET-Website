# ASI SVPCET — Phase 2: Role & Session Security Verification Report

**Project:** Analytics Society of India (ASI) – SVPCET Student Chapter  
**Verification Date:** 2026-12-27  
**Backend Test Environment:** Isolated temporary SQLite database (`backend/test/auth.test.js` via `node:test`)  
**Frontend Build:** `npm --prefix frontend run build` (`vite build`)  
**Production Database Status:** `data/asi.sqlite` was **never modified or reset**.

---

## 1. Admin Authorization

| Check | Status | Evidence |
|---|---|---|
| Admin can access authorized admin endpoints | **PASS** | `GET /api/admin/members` returned `200` with admin `asi_session` cookie (`backend/test/auth.test.js`). |
| Admin can access the admin dashboard | **PASS (Code + Build)** | `#admin` route in `frontend/src/pages/admin.js` + `frontend/src/main.js` renders dashboard when `state.adminSession` is true; Vite build passed. |
| Admin can manage permitted resources | **PASS** | Verified `PATCH /api/admin/members/:id/payment` (`200`), `POST /api/journal-events` (`201`), and `DELETE /api/journal-events/:id` (`200`) in `backend/test/auth.test.js`. |
| Admin session is validated on the backend | **PASS** | `requireAuth` + `requireAdmin` verify `sessions JOIN users` (`expires_at > now` and `role === 'admin'`) on every protected route (`backend/index.js`). |

## 2. Member Authorization

| Check | Status | Evidence |
|---|---|---|
| Member can access their own profile | **PASS** | `GET /api/profile` returned `200` with only the authenticated member's record (`backend/test/auth.test.js`). |
| Member cannot access admin-only APIs | **PASS** | Member requests to `GET /api/admin/members`, `PATCH /api/admin/members/:id/payment`, `PATCH /api/footer-settings`, `POST /api/journal-events`, `POST /api/train-events`, and `DELETE /api/committee/:id` all returned `403` (`backend/test/auth.test.js`). |
| Member cannot access another member's private profile | **PASS** | Registered second member (`priya_ds`); `GET /api/profile` returned only `priya_ds` (`aarav_ds` inaccessible); no `/api/profile/:id` route exists (`backend/test/auth.test.js`). |
| Member cannot change their role through API requests | **PASS** | `POST /api/signup` ignores client-supplied `role: "admin"` and forces `'member'`; no user role-update endpoint exists (`backend/index.js`, `backend/test/auth.test.js`). |
| Member cannot modify another user's account | **PASS** | `PATCH /api/admin/members/:id/payment` returned `403` for member session (`backend/test/auth.test.js`). |

## 3. Unauthenticated Access

| Check | Status | Evidence |
|---|---|---|
| Logged-out users cannot access protected admin APIs | **PASS** | Unauthenticated `GET /api/admin/members`, `PATCH /api/admin/members/:id/payment`, `PATCH /api/footer-settings` all returned `401` (`backend/test/auth.test.js`). |
| Logged-out users cannot access protected member APIs | **PASS** | Unauthenticated `GET /api/profile` and `POST /api/logout` returned `401` (`backend/test/auth.test.js`). |
| Expired sessions are rejected | **PASS** | Setting `sessions.expires_at` in the past caused `GET /api/profile` to return `401` (`backend/test/auth.test.js`). |

## 4. Session Security

| Check | Status | Evidence |
|---|---|---|
| Session persists across requests / refresh | **PASS** | Subsequent `GET /api/session` and `GET /api/profile` requests with `asi_session` cookie returned `200` with user/profile data (`backend/test/auth.test.js`). |
| Logout invalidates the session | **PASS** | `POST /api/logout` returned `200`, deleted the `sessions` row, and `GET /api/session` returned `{ user: null }` (`backend/test/auth.test.js`). |
| Previously issued session cookies cannot be reused after logout | **PASS** | `GET /api/profile` with the pre-logout cookie returned `401` (`backend/test/auth.test.js`). |
| Session rotation works on re-login | **PASS** | Re-logging in while sending an old `asi_session` cookie issued a new token and caused the old cookie to return `401` (`backend/test/auth.test.js`). |
| Cookie attributes appropriate for dev and prod | **PASS** | Verified `HttpOnly; SameSite=Lax; Path=/; Max-Age=28800` in dev (`backend/test/auth.test.js`), plus `Secure` when `NODE_ENV=production` or `COOKIE_SECURE=true` (`backend/index.js`). |

## 5. Frontend Code & Consistency Verification

| Check | Status | Evidence |
|---|---|---|
| Admin `401` and Member `401` session-expiry handling unified | **PASS (Code + Build)** | Updated `apiFetch()` in `frontend/src/state.js` so any `401` while `state.currentUser` is set (excluding `/api/login` and `/api/signup`) clears `currentUser`, `adminSession`, and `memberProfile` and dispatches `asi:session-expired`. |
| Admin redirect to `#admin` & Member redirect to `#profile` | **PASS (Code + Build)** | `doLogin()` in `frontend/src/main.js` sets `location.hash = "#admin"` for admin and `location.hash = "#profile"` for member. |
| Logged-out protection & navigation role toggles | **PASS (Code + Build)** | `renderAdmin()`/`renderProfile()` block private content when logged out; `updateLoginButton()` toggles `#adminNav`, `#profileNav`, `#joinNav`, `#joinFooter`. |

## 6. Automated Browser Runtime Verification

Automated Chrome DevTools verification (`browser` subagent) was attempted and could not connect because Chrome remote debugging was not active (`ENOENT: DevToolsActivePort`). Therefore, automated browser execution is marked **NOT TESTED**:

| # | Browser Runtime Check | Automated Browser Status |
|---|---|---|
| 1 | Admin login redirects to `#admin` | **NOT TESTED** |
| 2 | Member login redirects to `#profile` | **NOT TESTED** |
| 3 | Both sessions persist after refresh | **NOT TESTED** |
| 4 | Logout correctly clears authentication state | **NOT TESTED** |
| 5 | Direct access to protected pages while logged out is blocked | **NOT TESTED** |
| 6 | Expired admin sessions trigger `asi:session-expired` redirect & modal | **NOT TESTED** |
| 7 | Expired member sessions trigger `asi:session-expired` redirect & modal | **NOT TESTED** |
| 8 | Navigation updates correctly on login/logout | **NOT TESTED** |

### Manual Browser Test Checklist (for `http://127.0.0.1:5174`)
1. **Logged-out guard:** Open `http://127.0.0.1:5174/#admin` and `#profile` while logged out → confirm sign-in prompt appears, no private data renders, and `Admin` / `My Profile` nav links are hidden.
2. **Admin login & refresh:** Click **Login**, sign in as `asi-admin` → confirm redirect to `#admin`, header shows `Admin` + `Admin Logout`, `Join Now` + `My Profile` are hidden. Press **F5** → confirm `#admin` and registrations remain loaded.
3. **Admin session expiry:** Open DevTools → **Application → Cookies → `http://127.0.0.1:3000`** → delete `asi_session` → click **Refresh** inside Member Registrations → confirm app redirects to `#home`, header shows `Login`, and Login modal opens.
4. **Admin logout:** Log back in as `asi-admin`, click **Admin Logout** → confirm redirect to `#home` and `Login` / `Join Now` restored.
5. **Member login & refresh:** Click **Login**, sign in with a member's username or email → confirm redirect to `#profile`, header shows `My Profile` + `Member Logout`, `Join Now` + `Admin` are hidden. Press **F5** → confirm `#profile` remains loaded.
6. **Member session expiry:** Delete `asi_session` in DevTools → click **Refresh** on `#profile` → confirm redirect to `#home`, header shows `Login`, and Login modal opens.
7. **Member logout:** Log back in as member, click **Member Logout** → confirm redirect to `#home` and `Login` / `Join Now` restored.

## 7. Automated Test & Build Results (After Final Edit)

- **Backend Test Suite (`npm --prefix backend test`):** **8 / 8 passed, 0 failed** (`2859.17ms`).
- **Frontend Production Build (`npm --prefix frontend run build`):** **PASS** (`vite build`, 17 modules, `dist/` built in `546ms`).

## 8. Modified Files
- `frontend/src/state.js` — Unified `401` session-expiry handling in `apiFetch()` for both admin and member routes.
- `docs/AUTHORIZATION_SESSION_VERIFICATION.md` — Updated with unified `401` verification, `NOT TESTED` automated browser status, and manual browser checklist.
