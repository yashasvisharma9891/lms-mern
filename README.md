# Lead Management System (`lms-mern`)

![React](https://img.shields.io/badge/react-%2320232a.svg?style=flat&logo=react&logoColor=%2361DAFB)
![Vite](https://img.shields.io/badge/vite-v8.4-%23646CFF.svg?style=flat&logo=vite&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/tailwindcss-%2338B2AC.svg?style=flat&logo=tailwind-css&logoColor=white)
![NodeJS](https://img.shields.io/badge/node.js-6DA55F?style=flat&logo=node.js&logoColor=white)
![Express.js](https://img.shields.io/badge/express.js-5-%23404d59.svg?style=flat&logo=express&logoColor=%2361DAFB)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%209-%234ea94b.svg?style=flat&logo=mongodb&logoColor=white)
![Jest](https://img.shields.io/badge/Jest-15%2F15%20passing-C21325?style=flat&logo=jest&logoColor=white)

A single-operator **Lead Management System (LMS)** built with the MERN stack for enquiry tracking, IST-aware follow-up scheduling, append-only interaction logging, conversion analytics, and CSV/Excel reporting.

## Live Demo

* **Frontend (Vercel):** [`https://your-live-vercel-url.vercel.app`]
* **Backend API (Render):** [https://lms-mern-ghwn.onrender.com]
* **API Health Check:** [https://lms-mern-ghwn.onrender.com/api/health]
* **Source Repository:** [https://github.com/yashasvisharma9891/lms-mern]

> **Note:** The Render backend runs on a Free tier instance that spins down after inactivity, so the first login request after an idle period can take roughly 50 seconds or more to wake the server.

## Key Features

* **Single-Operator Authentication:** JWT-based sign-in with bcrypt-hashed passwords, protected routes, password change workflow, and intentionally disabled public registration (`/register` omitted).
* **Smart Lead Management:** Auto-incrementing human-readable IDs (`LMS-0001` via a `Counter` collection), Indian mobile number normalisation, duplicate mobile detection (`409 Conflict`), regex-safe search, multi-filter queries, pagination, and cascade deletion.
* **Append-Only Interaction History:** Logs calls and follow-up touchpoints chronologically while syncing parent lead status updates.
* **IST Follow-Up Queues (`Asia/Kolkata`):** Splits pending follow-ups into **Overdue**, **Today**, and **Upcoming** buckets in IST, excludes `Converted` leads from active queues, and supports one-step rescheduling and completion.
* **Analytics & Exports:** MongoDB `$facet` dashboard KPI cards, Recharts visualisations, course-wise and source-wise conversion summaries, and downloadable **CSV** and binary **Excel (`.xlsx`)** reports via ExcelJS.
* **Security & Production Hardening:**
  * `helmet`, `compression`, and comma-separated multi-origin `cors` configuration
  * Custom request sanitisation stripping MongoDB operator keys (`$` and `.`) from `body`, `query`, and `params`
  * Strict `express-validator` chains (`.isString().bail()` before `.trim()`)
  * Endpoint rate-limiting (`authLimiter` and general `apiLimiter`, health check exempt)
  * Global error middleware hiding stack traces when `NODE_ENV=production`
  * Frontend route-level code splitting via `React.lazy` + `Suspense` (keeping `LoginPage` eager for faster first paint)
  * Express 5 regex SPA fallback (`/^(?!\/api(?:\/|$)).*/` → `client/dist/index.html`) and Vercel rewrites (`client/vercel.json`)
   
## Tech Stack

| Layer| Technologies |
| :--- | :--- |
| **Frontend** | React, Vite (v8.4), React Router, Tailwind CSS, Recharts, Axios, React Hot Toast |
| **Backend** | Node.js, Express 5, Mongoose 9, JWT (`jsonwebtoken`), ExcelJS, `express-validator`, `express-rate-limit`, `helmet`, `cors`, `compression`, `morgan` |
| **Database** | MongoDB (Local Community Server for development/testing, MongoDB Atlas `ap-south-1` Mumbai for cloud) |
| **Testing** | Jest (`--runInBand`), Supertest (isolated `lms_test_db` with safety guard) |
| **Deployment** | Vercel (frontend SPA), Render (backend Web Service), MongoDB Atlas, plus local unified production mode |

## Folder Structure

```text
lms-mern/
├── package.json              # Root scripts (install, build, test, seed, start:prod)
├── render.yaml               # Render backend deployment blueprint
├── README.md
├── client/
│   ├── vercel.json           # SPA rewrite rule for deep-link refreshes
│   ├── vite.config.js        # Production build & preview configuration
│   ├── .env.production.example
│   └── src/
│       ├── api/axiosInstance.js
│       ├── components/
│       ├── context/AuthContext.jsx
│       ├── pages/            # Login, Dashboard, Leads, LeadDetails, EditLead, FollowUps, Reports, Settings
│       └── App.jsx           # Route-level React.lazy + Suspense splitting
└── server/
    ├── config/               # db.js, validateEnv.js
    ├── controllers/
    ├── middleware/           # auth, error, rateLimit, sanitize, validate
    ├── models/               # User, Lead, Interaction, Counter
    ├── routes/               # auth, lead, interaction, followup, dashboard, report
    ├── tests/                # setupEnv, testHelper, auth/leads/analytics tests (15/15 passing)
    ├── utils/                # dateHelper.js (IST), seedAdmin.js
    ├── .env.example
    └── server.js             # Express app + optional SERVE_CLIENT unified mode
```
## Core API Overview

All endpoints except `/api/health` and `/api/auth/login` require an `Authorization: Bearer <token>` header.

| Area | Method & Endpoint | Description |
| :--- | :--- | :--- |
| **Health** | `GET /api/health` | Service status check (outside rate limiter) |
| **Auth** | `POST /api/auth/login` | Operator login returning JWT (rate-limited) |
| **Auth** | `GET /api/auth/me` | Fetch current authenticated operator profile |
| **Auth** | `PUT /api/auth/change-password` | Update operator password (rate-limited) |
| **Auth** | `POST /api/auth/logout` | Logout current operator session |
| **Leads** | `POST /api/leads` | Create lead (`LMS-XXXX`, mobile normalisation, duplicate `409` check) |
| **Leads** | `GET /api/leads` | List leads with regex-safe search, filters, and pagination |
| **Leads** | `/api/leads/:id` | Single-lead read, update, and cascade-delete *(see `server/routes/leadRoutes.js`)* |
| **Interactions** | `/api/interactions` | Append-only call/follow-up log synced with parent lead *(see `server/routes/interactionRoutes.js`)* |
| **Follow-ups** | `GET /api/followups` | Fetch Overdue, Today, and Upcoming queues in IST |
| **Follow-ups** | `PATCH /api/followups/:id/reschedule` | Move a follow-up date and append remarks |
| **Follow-ups** | `POST /api/followups/:id/complete` | Complete a follow-up, clear queue, and log interaction |
| **Dashboard** | `GET /api/dashboard` | `$facet` KPI summary cards and 6-status pipeline overview |
| **Reports** | `GET /api/reports?period=all` | Conversion summary, course-wise, and source-wise analytics |
| **Reports** | `GET /api/reports/export/csv` | Download filtered leads report as CSV |
| **Reports** | `GET /api/reports/export/excel` | Download formatted `.xlsx` workbook via ExcelJS |

## Frontend Routes

* `/login` — Operator Sign In (eagerly loaded)
* `/` — Dashboard KPIs & Pipeline Overview
* `/leads` — Searchable & Filterable Lead List
* `/leads/new` — Add New Lead
* `/leads/:id` — Lead Details & Interaction Timeline
* `/leads/:id/edit` — Edit Lead
* `/followups` — IST Follow-Up Queues (Overdue / Today / Upcoming)
* `/reports` — Analytics Charts, CSV & Excel Exports
* `/settings` — Operator Account & Password Settings

## Environment Variables

Copy `server/.env.example` to `server/.env` (never commit `.env` files to Git):

| Variable | Location | Purpose |
| :--- | :--- | :--- |
| `NODE_ENV` | `server` | `development` or `production` |
| `PORT` | `server` | HTTP port (`5000` locally; assigned by host in cloud) |
| `MONGO_URI` | `server` | Local (`mongodb://127.0.0.1:27017/lms_db`) or Atlas SRV URI ending in `/lms_db?...` |
| `JWT_SECRET` | `server` | Long random secret (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) |
| `JWT_EXPIRES_IN` | `server` | Token lifetime (e.g., `7d`) |
| `CLIENT_URL` | `server` | Comma-separated allowed CORS origins (no trailing slash) |
| `SERVE_CLIENT` | `server` | `true` for unified single-server hosting; `false` for split Vercel + Render |
| `ADMIN_NAME`, `ADMIN_USERNAME`, `ADMIN_PASSWORD` | `server` | Used only once by `npm run seed` to create the operator account |
| `VITE_API_BASE_URL` | `client` | Backend API base URL ending in `/api` (falls back to `/api` in unified prod) |

## Getting Started Locally

### 1. Install Dependencies
```bash
git clone [https://github.com/yashasvisharma9891/lms-mern.git](https://github.com/yashasvisharma9891/lms-mern.git)
cd lms-mern
npm run install:all

### 2. Seed the Single Operator Account (Local MongoDB Running)
Configure `server/.env` from `server/.env.example`, then run:
```bash
npm run seed:server

### 3. Run in Development Mode
Start backend (`http://localhost:5000`) and frontend (`http://localhost:5173`) in separate terminals:
```bash
cd server && npm run dev
```
```bash
cd client && npm run dev
```

### 4. Run in Local Unified Production Mode (Single Port `5000`)
Builds `client/dist` and serves both the React SPA and Express API from `http://localhost:5000`:
```bash
npm run start:prod
```
## Automated Tests

Runs **3 Jest + Supertest suites (15 tests)** sequentially (`--runInBand`) against an isolated `lms_test_db` database with a safety guard blocking non-test database names:

```bash
npm run test:server
```

* `tests/auth.test.js` (7 tests) — Auth, health check, rate-limiting, validation, and security middleware
* `tests/leads.test.js` (5 tests) — Auto `LMS-0001` IDs, Indian mobile validation, duplicate `409`, regex-safe search, interaction sync, and cascade delete
* `tests/analytics.test.js` (3 tests) — IST follow-up buckets, `$facet` dashboard KPIs, reports JSON, CSV, and binary `.xlsx` (`PK` ZIP signature) exports

---

## Cloud Deployment Summary

* **Database:** MongoDB Atlas M0 cluster in Mumbai (`ap-south-1`), database `lms_db` (seeded once via CLI with `utils/seedAdmin.js`).
* **Backend:** Render Web Service (`rootDir: server`, `npm install`, `npm start`, health check `/api/health`, config blueprint in `render.yaml`).
* **Frontend:** Vercel (`Root Directory: client`, Vite build to `dist`, SPA rewrites via `client/vercel.json`, `VITE_API_BASE_URL` pointing to Render `/api`).

---

## Author

**Yashasvi Sharma**  
* GitHub: [@yashasvisharma9891](https://github.com/yashasvisharma9891)  
* LinkedIn: [linkedin.com/in/yashasvi-sharma-4a7866362](https://www.linkedin.com/in/yashasvi-sharma-4a7866362)