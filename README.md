# ASI-SVPCET-Website

Frontend-only website for the Analytics Society of India student chapter at
St. Vincent Pallotti College of Engineering & Technology.

## Run locally

Requirements: Node.js 20.19 or newer.

```powershell
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite. Build a static production bundle with
`npm run build`; the output is written to `frontend/dist`.

## Demo limitations

- Login and the admin dashboard are UI demonstrations only. They do not
  authenticate users or restrict access.
- Registration does not send or save personal information.
- Event and gallery entries are sample content. Demo changes are held only in
  page memory and disappear when the page is refreshed.
- Gallery image uploads and production administration are not implemented.

Confirm all chapter names, dates, venues, contact details and social links with
SVPCET before publishing the site.
