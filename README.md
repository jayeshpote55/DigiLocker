# SecureVault — a DigiLocker-style document vault

A full-stack document locker: users register/log in, upload identity, education,
financial, and other documents, and every file gets a SHA-256 integrity seal on
upload. Built with **Node.js, Express, MongoDB (Mongoose), JWT auth**, and a
hand-built responsive frontend (no framework needed).

## Features

- Email/password registration & login (bcrypt-hashed passwords, JWT sessions in an HTTP-only cookie)
- Upload PDFs, images, and Word docs (10MB limit, type-restricted)
- Every document gets a SHA-256 hash "seal" computed on upload, shown in the UI
- Search, category filters, starring, download, inline preview, delete
- Per-user storage stats and category breakdown
- Rate-limited auth routes, Helmet security headers, input validation
- Fully responsive UI with a custom "trust vault" visual identity

## Project structure

```
digilocker/
├── server.js                # Express app entry point
├── config/db.js             # MongoDB connection
├── models/                  # User.js, Document.js (Mongoose schemas)
├── middleware/               # auth.js (JWT guard), upload.js (multer)
├── routes/                  # auth.js, documents.js
├── public/                  # Static frontend (no build step)
│   ├── index.html           # Landing page
│   ├── login.html / register.html
│   ├── dashboard.html       # Main app
│   ├── css/                 # base.css, landing.css, auth.css, dashboard.css
│   └── js/                  # common.js, auth.js, dashboard.js
├── uploads/                 # Uploaded files land here (gitignored in production)
├── .env.example
└── package.json
```

## Run it locally

**1. Prerequisites:** Node.js 18+, and a MongoDB instance — either:
   - Local MongoDB Community Server ([download](https://www.mongodb.com/try/download/community)), or
   - A free MongoDB Atlas cluster ([atlas.mongodb.com](https://www.mongodb.com/cloud/atlas/register)) — recommended, takes 5 minutes

**2. Install dependencies**
```bash
npm install
```

**3. Configure environment**
```bash
cp .env.example .env
```
Edit `.env`:
- `MONGO_URI` — your local or Atlas connection string
- `JWT_SECRET` — generate one with `openssl rand -hex 32`

**4. Start the server**
```bash
npm run dev     # with auto-reload (nodemon)
# or
npm start
```

Visit **http://localhost:5000**. Register an account, log in, and start uploading.

## Deploying it for real (so you can share a link)

This is a single Node.js server (no separate frontend build), so any Node host works:

### Option A — Render.com (free tier, easiest)
1. Push this folder to a GitHub repo.
2. On Render: **New → Web Service** → connect the repo.
3. Build command: `npm install` · Start command: `npm start`
4. Add environment variables from your `.env` (`MONGO_URI`, `JWT_SECRET`, `NODE_ENV=production`, `CLIENT_URL=<your Render URL>`).
5. Create a free MongoDB Atlas cluster and paste its connection string as `MONGO_URI`. Whitelist `0.0.0.0/0` in Atlas Network Access (or Render's static IP if you upgrade).

### Option B — Railway.app
Same idea: connect the repo, set the same environment variables, deploy. Railway also offers a MongoDB plugin if you don't want Atlas.

### Option C — A VPS (DigitalOcean, EC2, etc.)
```bash
git clone <your-repo>
cd digilocker
npm install --production
cp .env.example .env   # fill in real values
npm install -g pm2
pm2 start server.js --name securevault
pm2 save
```
Put Nginx or Caddy in front for HTTPS and a domain name.

### ⚠️ Important before sharing publicly
- **Uploaded files are stored on local disk** (`/uploads`) in this version. Most hosts (Render, Railway, Heroku) have an *ephemeral* filesystem — files can vanish on redeploy. For a real public launch, swap the storage in `middleware/upload.js` / `routes/documents.js` for an object store (AWS S3, Cloudflare R2, or MongoDB GridFS) so uploads persist. This is the one piece I'd change first before treating it as production-grade for real documents.
- Set a strong, unique `JWT_SECRET` in production — never reuse the example value.
- Use a real Atlas cluster (not a local Mongo) so data survives redeploys.
- Consider adding email verification and 2FA if this will hold real government IDs.

## Security notes (what's already built in)

- Passwords hashed with bcrypt (12 salt rounds), never stored or returned in plain text
- JWT stored in an HTTP-only, `SameSite=Lax` cookie (also returned in the response for API/testing use)
- Auth routes rate-limited (30 requests / 15 min) against brute force
- Every file request checks `owner` against the logged-in user — no one can access another user's documents by guessing an ID
- File type allowlist + 10MB size cap on uploads
- Helmet sets standard security headers

## Tech stack

Backend: Node.js, Express, Mongoose, JWT, bcryptjs, multer, helmet, express-rate-limit, express-validator
Frontend: vanilla HTML/CSS/JS (no build tools, no framework) — fast to load, easy to modify
