# ASI SVPCET — Railway Backend Deployment Guide

**Project:** Analytics Society of India (ASI) – SVPCET Student Chapter  
**Frontend:** Vite + Vanilla JS on Vercel (`https://asi-svpcet-website.vercel.app`)  
**Backend:** Node.js ESM + Express 5 + SQLite (`better-sqlite3`) + Multer on Railway  
**GitHub Repository:** `https://github.com/Harshlokhande07/ASI-SVPCET-Website.git`

---

## 1. Railway Project Creation & GitHub Connection
1. Sign in to [Railway](https://railway.app) and click **New Project → Deploy from GitHub repo**.
2. Select `Harshlokhande07/ASI-SVPCET-Website` and branch `main`.
3. If Railway creates a root service, open **Service Settings** before the first deploy.

## 2. Root Directory & Start Command
In **Service Settings → Source / Build / Deploy**:
- **Root Directory:** `backend`
- **Build Command:** `npm install` *(Railway auto-detects `backend/package.json` and Node `>=20.19.0`)*
- **Start Command:** `npm start` *(runs `node --env-file-if-exists=.env index.js`, which works without a `.env` file on Railway)*
- **Replica Count:** Keep at **1** (SQLite + local `/data/gallery` + in-memory rate limiting require a single instance).

## 3. Persistent Volume Configuration (`/data`)
1. In your Railway service, open **Volumes → Add Volume**.
2. Set the **Mount Path** to:
   ```text
   /data
   ```
3. With `DATABASE_PATH=/data/asi.sqlite` and `UPLOAD_DIR=/data/gallery`:
   - SQLite database & WAL files live at `/data/asi.sqlite`.
   - Gallery & committee uploads live at `/data/gallery/` (and staging at `/data/gallery/.staging/`).
   - Both survive redeployments and restarts.

## 4. Required Environment Variable Names
Add these variables in Railway **Service → Variables** (do **not** commit `.env` to Git):

| Variable Name | Recommended Production Value / Purpose |
|---|---|
| `NODE_ENV` | `production` |
| `HOST` | `0.0.0.0` |
| `PORT` | Injected automatically by Railway (fallback `3000`) |
| `DATABASE_PATH` | `/data/asi.sqlite` |
| `UPLOAD_DIR` | `/data/gallery` |
| `REQUIRE_EXISTING_DATABASE` | `false` on first boot/import; set `true` once `/data/asi.sqlite` is populated |
| `APP_ORIGINS` | `https://asi-svpcet-website.vercel.app` |
| `COOKIE_SECURE` | `true` |
| `COOKIE_SAME_SITE` | `Lax` (if proxied via Vercel `/api/*` rewrite) or `None` (if Vercel calls Railway domain directly cross-origin) |
| `ADMIN_USERNAME` | Your admin username (3–32 chars `[A-Za-z0-9._-]`) |
| `ADMIN_PASSWORD` | Strong admin password (minimum 12 characters) |
| `SESSION_SECRET` | Random 32+ character secret (**required** in `production`) |
| `LOGIN_RATE_LIMIT` | `5` (optional) |
| `LOGIN_RATE_WINDOW_MS` | `900000` (optional) |

## 5. Health-Check Configuration
In **Service Settings → Deploy → Healthcheck**:
- **Healthcheck Path:** `/api/health`
- `GET /api/health` runs `SELECT 1` against SQLite and returns `200 { "ok": true, "database": "ok" }` (or `503` if DB is unavailable).

## 6. Database Initialization / Import Instructions
- **Fresh Production Start:** Keep `REQUIRE_EXISTING_DATABASE=false` on the very first deploy so `backend/index.js` creates `/data/asi.sqlite`, applies all 9 tables, seeds default Train/Journal/Committee/Footer records, and creates the initial admin user from `ADMIN_USERNAME`/`ADMIN_PASSWORD`.
- **Importing Your Existing Local Database:**
  1. Never commit `data/asi.sqlite` to Git.
  2. Temporarily stop writes or checkpoint WAL locally, then copy your existing `asi.sqlite` (and any files in `data/gallery/`) onto the Railway `/data` volume (e.g., via Railway CLI `railway run` / SSH or a one-time upload to `/data/asi.sqlite` and `/data/gallery/`).
  3. After verifying `/data/asi.sqlite` is present, set `REQUIRE_EXISTING_DATABASE=true` so a misconfigured volume mount fails loudly instead of silently creating an empty database.

## 7. Gallery Upload Persistence
- Uploaded gallery and committee images are written to `UPLOAD_DIR` (`/data/gallery/`) and served at `/uploads/<filename>`.
- Existing URLs (`/uploads/<filename>`) remain unchanged and persist across Railway redeployments as long as `/data` is mounted.

## 8. Railway Public Domain & Vercel Proxy Setup
1. **Railway Public Domain:**
   - In Railway **Service → Settings → Networking → Public Networking**, click **Generate Domain** (e.g., `https://asi-svpcet-backend.up.railway.app`).
2. **Vercel Project Configuration (`frontend` Root Directory):**
   - In Vercel **Project Settings → General**, confirm **Root Directory** is `frontend`.
   - `frontend/vercel.json` rewrites `/api/:path*` and `/uploads/:path*` to the serverless proxy `frontend/api/railway-proxy.js`.
   - Because requests stay same-origin on `https://asi-svpcet-website.vercel.app`, `frontend/src/state.js` keeps `API_BASE = ""` and `COOKIE_SAME_SITE=Lax` works without cross-site cookie blocking.
3. **Vercel Environment Variable:**
   - In Vercel **Project Settings → Environment Variables**, add:
     - `RAILWAY_BACKEND_URL` = `https://<your-railway-domain>` (no trailing slash)
   - Redeploy Vercel after adding `RAILWAY_BACKEND_URL`.

## 9. Deployment Verification
1. **Backend Health:** `GET https://<your-railway-domain>/api/health` → `200 { "ok": true, "database": "ok" }`.
2. **Vercel Proxy Check:** `GET https://asi-svpcet-website.vercel.app/api/health` → `200 { "ok": true, "database": "ok" }`.
3. **Admin Login & Dashboard:** On `https://asi-svpcet-website.vercel.app/`, sign in as admin → confirm `POST /api/login` returns `200` JSON, `asi_session` cookie (`HttpOnly; Secure; SameSite=Lax`) is stored, and `#admin` loads Member Registrations.
4. **Member Login & Profile:** Sign in as a normal member → confirm redirect to `#profile` and `GET /api/profile` returns `200`.
5. **Gallery & Persistence:** Upload an album/photo as admin, redeploy Railway, and confirm the album and `/uploads/<filename>` image still load.

## 10. Rollback Procedure
1. In Railway **Deployments**, click **Rollback** on the previous healthy deployment.
2. Because `/data/asi.sqlite` and `/data/gallery/` live on the persistent volume, rolling back the application container preserves all database records and uploaded photos.
3. Keep periodic backups of `/data/asi.sqlite` before schema changes.
