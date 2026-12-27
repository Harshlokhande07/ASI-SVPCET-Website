# ASI-SVPCET-Website

Website for the Analytics Society of India student chapter at St. Vincent
Pallotti College of Engineering & Technology.

## Run locally

Requirements: Node.js 20.19 or newer.

1. Open a terminal in `frontend` and install the dependencies:

   ```powershell
   npm install
   ```

2. Create the local environment file and set an administrator password with at
   least 12 characters. Do not commit `frontend/.env`.

   ```powershell
   Copy-Item .env.example .env
   ```

3. Start the API server in one terminal:

   ```powershell
   npm run dev:api
   ```

4. Start the website in a second terminal:

   ```powershell
   npm run dev
   ```

Open the Vite URL printed in the terminal (normally
`http://127.0.0.1:5174`). Live Server also works at its default local port
`5500` as long as the API server is running. The API stores accounts in
`data/asi.sqlite`.

## Member and admin accounts

- New members create an account with their name, date of birth, address, year
  of study, college, email, phone, enrollment number, department, username,
  password, and reason for joining. Age is calculated from date of birth.
- Existing members sign in with only their username and password.
- Member registrations start with payment status `pending`. An administrator
  can change it to `paid` or `waived`.
- On first startup, the values in `ADMIN_USERNAME` and `ADMIN_PASSWORD` create
  the administrator account. Sign in with those credentials to open the Admin
  page. Changing `ADMIN_PASSWORD` in `.env` and restarting the server changes
  the administrator password.
- Only the administrator API can read member records or change payment status.
  Passwords are stored as derived hashes, and the session token is held in an
  HttpOnly cookie.
- Signed-in members and administrators do not see the public Join Now links.
- Administrators can create, edit, and delete Events Journal entries and
  homepage train events independently. They can also manage event albums and
  photos from the Gallery page.
- Administrators can add, edit, reorder, and remove committee profiles,
  including bios, uploaded profile photos, and social links.
- Administrators can edit the public footer's organization, contact, social
  profile, and copyright details from the Admin page. The footer's Quick Links
  remain fixed.
- SQLite stores event content, committee profiles, and footer settings in
  `data/asi.sqlite`;
  uploaded gallery and profile photos are stored under `data/gallery`. Keep
  both locations on persistent storage and include them in backups.
- The member table contains private personal information. For a live site,
  deploy the frontend and API together over HTTPS, restrict access to the
  server/database, and use persistent storage. Do not use the development
  server as a public production host.

## Production build

From `frontend`, build the static frontend with `npm run build`. Set the
production environment variables (including `NODE_ENV=production` and
`APP_ORIGINS` for the deployed site), then run `npm start` to serve the built
site and API together. Production cookies require HTTPS.
