# Kalyan SocietyOS (MERN)

Cooperative housing society management. React (Vite) + Node/Express + MongoDB.

## Society rules built in
- Maintenance is **Rs 1500 per month, same for every bungalow**, collected from the 1st to the **10th**.
- **No late fee.** Unpaid bills after the 10th show as "Overdue".
- Payment is **one full Rs 1500, cash only**. No part payments, no advance.
- **Only the Treasurer** records cash and creates the numbered receipt (RCP-2026-0001...). A wrong receipt is cancelled with a reason; it stays in the records.
- The Treasurer adds expenses with an **explanation and a bill (photo/PDF)**. **Every member** can see them.
- The **Society Admin creates the Treasurer** (and other logins) in **Users & Logins**. Each person gets a one-time link to set their own password. If email is not set up, the screen shows the link so you can send it on WhatsApp.
- **Reports & Excel** downloads your three sheets (same layout as your own Excel sheets: Maintenance Collection with bungalows 1..32 in rows, Monthly Expense, Account Balance), all in one file or one by one. Set the **opening balance** there once.

## Module status
| # | Module | Status |
|---|--------|--------|
| 1 | Login, roles, society data separation, password reset, audit log | **Done** |
| 2 | Members (add one, add many by paste, member logins) | **Done** |
| 3 | Monthly bills (Rs 1500, no duplicates) | **Done** |
| 4 | Cash payments and numbered receipts, cancel with reason | **Done** |
| 5 | Expenses with bill upload, visible to all members | **Done** |
| 5b | Users & Logins (Society Admin creates Treasurer), Excel export in your sheet layout | **Done** |
| 6 | Notices, complaints, meetings and voting, visitors | Next (screens still show demo data) |
| 7 | Reports (PDF/Excel), reminders by email/SMS, backups | Planned |

The Super Admin screen and the notices/complaints/meetings/visitors screens still show demo data in the browser until their modules are built.

## Run on your computer
1. Install Node 20+ and MongoDB Community (or use a free MongoDB Atlas database).
2. Backend:
   ```
   cd backend
   cp .env.example .env      # set MONGODB_URI and JWT_ACCESS_SECRET
   npm install
   npm run seed:dev          # demo users, password Kalyan@2026 (dev only)
   npm run dev
   ```
3. Frontend (second terminal):
   ```
   cd frontend
   npm install
   npm run dev               # http://localhost:3000 (calls the API on port 5000)
   ```

Demo logins (after `seed:dev`), password `Kalyan@2026`:
- treasurer@kalyanparivar.org (Society Admin screen, can record cash)
- secretary@kalyanparivar.org (Society Admin screen, cannot record cash)
- rajesh.patel.b14@kalyanparivar.org (Member)
- platform.admin@kalyansocietyos.in (Super Admin)

## Put it live (one service + MongoDB Atlas)
1. **Database:** create a free cluster at mongodb.com/atlas. Create a database user. Network access: allow your host's IPs (or 0.0.0.0/0 for a start). Copy the connection string.
2. **Code:** push this folder to GitHub.
3. **Host** (Render, Railway, etc.) as one Node web service. This GitHub repository contains the app inside `society-app/`; on Render, set the service's **Root Directory** to `society-app`:
   - Build command: `npm run build`
   - Start command: `npm start`
   - Environment variables: `NODE_ENV=production`, `APP_URL=https://your-site-url`, `MONGODB_URI=<Atlas string>`, `JWT_ACCESS_SECRET=<random 48 bytes>`, plus SMTP settings for reset emails.
   The repository-root `render.yaml` contains these Render settings. For an existing Render service, update its Root Directory and commands in the Dashboard, or create/sync a Blueprint from the file.
4. **Create your society and your Treasurer login** (host shell, once):
   ```
   SOCIETY_NAME="Shree Kalyan Bungalows" SOCIETY_REG_NO="<your reg no>" SOCIETY_CITY="Godhra" \
   TREASURER_NAME="Your Name" TREASURER_EMAIL=you@example.com npm --prefix backend run create:society
   ```
   It prints a link. Open it to set your password, then sign in as "Society Admin".
   (Want the Society Admin first, who then creates the Treasurer inside the website? Add `FIRST_USER_ROLE=society_admin`.)
5. In the site: **Members > Add Many** (paste your 32 bungalows), then **Create Bills** for the month, then **Record Cash Payment** as people pay.
6. Optional platform owner login: `npm --prefix backend run create:superadmin`.

Do not run `seed:dev` in production (it refuses to).

## Tests
`cd backend && npm test` runs the permission/token/password tests. Set `MONGODB_TEST_URI` to a throw-away database to also run the 37 integration tests (login, lockout, token reuse, cross-society access, IDOR, privilege escalation, no duplicate bills, one receipt per bill even on double-click, Treasurer-only cash, bill upload checks).

## Security built in (Module 1)
bcrypt (cost 12) · 15-min access token + rotating HttpOnly refresh cookie with reuse detection · lockout with growing delays · rate limits · Helmet + CSP · NoSQL-injection stripping · strict input schemas · permissions checked on every route · society taken from the database, never from the request · immutable audit log · password reset with single-use 30-min token.

Not yet done: MFA for privileged users, file uploads, payment gateway, backups automation. They come with their modules.
