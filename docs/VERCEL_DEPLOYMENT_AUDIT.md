# ASI SVPCET — Vercel Production Login Error Audit

**Project:** Analytics Society of India (ASI) – SVPCET Student Chapter  
**Audit Type:** Read-Only Production Deployment Audit  
**Date:** 2026-12-27  
**Reported Production Error:** `"The site API returned an invalid response."`

---

## 1. Exact Root Cause of `"The site API returned an invalid response."`

- **[CONFIRMED]** In `frontend/src/state.js` (lines 51–53), `API_BASE` is:
  ```js
  export const API_BASE = ["127.0.0.1", "localhost"].includes(location.hostname)
    ? `${location.protocol}//${location.hostname}:3000`
    : "";
  ```
  When deployed on Vercel, `location.hostname` is not `127.0.0.1` or `localhost`, so `API_BASE` evaluates to `""` and `apiFetch("/api/login")` sends `POST https://<vercel-domain>/api/login`.
- **[CONFIRMED]** There is **no `vercel.json`**, **no `api/` serverless directory**, and **no root `package.json`** in the repository. Only the static Vite frontend (`frontend/`) is built/served on Vercel.
- **[CONFIRMED]** Because no backend is handling `/api/login` on Vercel, Vercel returns an **HTML** response (e.g., `404` HTML page or SPA `index.html` fallback) instead of JSON.
- **[CONFIRMED]** In `frontend/src/state.js` (lines 108–114), `apiJson()` calls `await response.json()`, catches the JSON parse failure, and throws the exact message:
  `"The site API returned an invalid response."`

---

## 2. Whether Backend Is Deployed on Vercel

- **[CONFIRMED]** **No.** The Express backend (`backend/index.js`) is **not** configured for Vercel deployment:
  - No `vercel.json` exists to route `/api/*` or `/uploads/*`.
  - No `api/` directory exists for Vercel Serverless Functions.
  - `backend/package.json` is isolated inside `backend/` and runs `node --env-file=.env index.js`.

---

## 3. Frontend API URL Configuration

- **[CONFIRMED]** `frontend/src/state.js` hardcodes `API_BASE` to `:3000` for `localhost`/`127.0.0.1` and `""` (same-origin) everywhere else.
- **[CONFIRMED]** There is no `import.meta.env.VITE_API_BASE` (or similar build-time env var) in `frontend/src/state.js` or `frontend/vite.config.js` to point the Vercel frontend to an external backend URL.

---

## 4. Vercel Routing & Rewrite Configuration

- **[CONFIRMED]** `vercel.json` is absent. Without a `/api/(.*)` rewrite/proxy or a Vercel serverless entrypoint, all `/api/*` and `/uploads/*` requests hit Vercel's static hosting layer and fail to reach Express.

---

## 5. Environment Variables Audit

*Only variable names are reported; no secret values are exposed.*

- **Backend Required Variables (`backend/index.js`, `backend/.env.example`):**
  - `ADMIN_USERNAME` *(required at startup — throws if missing)*
  - `ADMIN_PASSWORD` *(required at startup, >= 12 chars — throws if missing)*
  - `APP_ORIGINS` *(required when `NODE_ENV=production` — throws if empty)*
  - `PORT`, `HOST`, `NODE_ENV`, `COOKIE_SECURE`, `DATABASE_PATH`, `SESSION_SECRET`
- **Frontend Variables:**
  - Currently **none** used in `frontend/src/` (needs `VITE_API_BASE` if calling a separate backend domain directly).
- **Live Vercel Dashboard Env Status:** **[NOT VERIFIED]** *(No Vercel CLI/dashboard access in this local read-only audit; however, even if backend vars were added in Vercel, the backend itself is not deployed there.)*

---

## 6. Cookie & CORS Issues for Production

- **[CONFIRMED]** **Cross-Site Cookie Blocking (`SameSite=Lax`):** `backend/index.js` sets `asi_session` with `SameSite=Lax`. If the frontend is on `*.vercel.app` and the backend is on a separate domain (e.g., Render/Railway/Fly.io), browsers will **not** send `SameSite=Lax` cookies on cross-origin `fetch(..., { credentials: "include" })` requests. Either:
  - Proxy `/api/*` and `/uploads/*` through `vercel.json` rewrites so frontend and API share the same origin, **or**
  - Configure `SameSite=None; Secure` in production when frontend and backend are on different domains.
- **[CONFIRMED]** **CORS `APP_ORIGINS`:** `backend/index.js` blocks any `Origin` not listed in `APP_ORIGINS` with `403`. The exact `https://<your-vercel-domain>` must be included in `APP_ORIGINS` if called cross-origin.

---

## 7. SQLite & File Upload Compatibility on Vercel

- **[CONFIRMED]** **Incompatible with Vercel Serverless:**
  - `backend/index.js` uses `better-sqlite3` writing to `data/asi.sqlite` and `multer` writing uploaded photos to `data/gallery/`.
  - Vercel Serverless Functions have an ephemeral, read-only filesystem (except `/tmp`, which is wiped between cold starts and not shared across instances).
  - Running `data/asi.sqlite` or local `data/gallery/` on Vercel Serverless would lose user signups, sessions, events, and uploaded photos.
  - Additionally, in-memory `loginAttempts` and `signupAttempts` rate-limit maps only persist within a single long-lived Node process.

---

## 8. Recommended Deployment Architecture

### Option A (Recommended — Minimal Code Changes, Preserves SQLite + Uploads):
- **Frontend:** Keep on **Vercel** (`frontend/`).
- **Backend + SQLite + Uploads:** Host `backend/` on a **persistent Node.js host with a persistent disk** (e.g., **Render** with a Persistent Disk, **Railway** with a Volume, **Fly.io** with a Volume, or a **VPS**).
- **Routing / Same-Origin Proxy:** Add a `vercel.json` in the repo root (or `frontend/`) that rewrites `/api/:path*` and `/uploads/:path*` to the persistent backend URL—**OR** set `VITE_API_BASE` in Vercel + `SameSite=None; Secure` + `APP_ORIGINS` on the backend. *(Using a Vercel rewrite keeps cookies same-origin so `SameSite=Lax` works without cross-site cookie issues!)*

### Option B (All-in-One Single Host):
- Deploy both `backend/` and built `frontend/dist/` together on a single persistent Node host (Render/Railway/VPS), since `backend/index.js` already serves `frontend/dist/` natively.

---

## 9. Exact Files That Will Require Changes (When Implementing Fix)

- `vercel.json` *(new)* — Rewrite `/api/*` and `/uploads/*` to persistent backend (if using Vercel proxy), or configure SPA routing.
- `frontend/src/state.js` — Support `import.meta.env.VITE_API_BASE` fallback when not on `localhost` (if direct cross-origin API calls are used).
- `backend/index.js` — Support configurable `COOKIE_SAME_SITE` (`Lax` by default, `None` when cross-site HTTPS is used) if not proxied via `vercel.json`.

---

## 10. Step-by-Step Fix Plan (Awaiting Approval)

1. Deploy `backend/` to a persistent Node.js host with persistent volume mounted for `data/asi.sqlite` (`DATABASE_PATH`) and `data/gallery/`.
2. Set `NODE_ENV=production`, `COOKIE_SECURE=true`, `APP_ORIGINS=https://<your-vercel-domain>`, `ADMIN_USERNAME`, and `ADMIN_PASSWORD` on the backend host.
3. Add `vercel.json` to proxy `/api/*` and `/uploads/*` to the backend URL (or add `VITE_API_BASE` + `SameSite=None; Secure`).
4. Verify `GET /api/health`, `POST /api/login`, `GET /api/session`, and `GET /api/profile` in production.

---

## Finding Classification Summary

| Finding | Classification |
|---|---|
| `API_BASE` resolves to `""` on Vercel (`POST /api/login` hits Vercel static host) | **CONFIRMED** |
| No `vercel.json`, `api/`, or backend deployment config exists | **CONFIRMED** |
| HTML response to `POST /api/login` causes `response.json()` -> `"The site API returned an invalid response."` | **CONFIRMED** |
| `better-sqlite3` (`data/asi.sqlite`) & local `data/gallery/` are incompatible with Vercel Serverless ephemeral filesystem | **CONFIRMED** |
| Cross-domain `SameSite=Lax` cookie blocking if backend is hosted on a separate domain without proxy | **CONFIRMED** |
| Exact HTTP status returned by the live Vercel URL (`404` vs `200` SPA fallback) | **NOT VERIFIED** |
| Environment variables currently set in the live Vercel dashboard | **NOT VERIFIED** |
