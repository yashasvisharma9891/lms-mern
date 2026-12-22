# Project Documentation — Lead Management System (MERN Stack)

**Submitted By:** Yashasvi Sharma  
**GitHub Repository:** https://github.com/yashasvisharma9891/lms-mern  
**Live Frontend (Vercel):** <PASTE_YOUR_VERCEL_URL_HERE>  
**Live Backend API (Render):** https://lms-mern-ghwn.onrender.com  

---

## 1. Problem Statement & Objective
Institutes and counselling teams often manage enquiries across scattered spreadsheets, leading to missed callbacks, duplicate mobile entries, zero interaction audit trails, and manual conversion reporting. This project delivers a secure, single-operator **Lead Management System (LMS)** that centralises enquiry intake, enforces Indian mobile validation, tracks IST-aware daily follow-ups, preserves append-only counselling history, and generates instant analytics and CSV/Excel exports.

---

## 2. System Architecture

```text
[ React + Vite 8 + Tailwind CSS (Vercel CDN) ]
                     |
         HTTPS + Bearer JWT (Axios)
                     v
[ Node.js + Express 5 REST API (Render Web Service) ]
   ├── Helmet + Multi-Origin CORS + Compression
   ├── NoSQL Sanitisation ($ / . stripping) + express-validator
   ├── Rate Limiter (authLimiter / apiLimiter; /api/health exempt)
   └── Controllers: Auth | Leads | Interactions | Follow-ups | Dashboard | Reports (ExcelJS)
                     |
             Mongoose 9 ODM
                     v
[ MongoDB Atlas M0 — Mumbai (ap-south-1) | DB: lms_db ]
```

*Also supports **Unified Local Production Mode** (`npm run start:prod`), where Express serves the minified `client/dist` SPA directly on `http://localhost:5000` with an Express 5 regex fallback (`/^\/(?!api(?:\/|$)).*/`).*

---

## 3. Major Modules

1. **Authentication & Security Module (`/login`, `/settings`)**
   * Single-operator architecture—public registration (`/register`) is intentionally disabled.
   * JWT Bearer authentication (`7d` expiry), bcrypt password hashing, password change workflow, automatic `401` session expiry interceptor, and brute-force rate limiting.
2. **Dashboard Module (`/`)**
   * Powered by a single MongoDB `$facet` aggregation pipeline returning total leads, converted leads, conversion percentage, pending/overdue/today/upcoming follow-up counts, and a 6-status pipeline overview rendered with Recharts.
3. **Lead Management Module (`/leads`, `/leads/new`, `/leads/:id`, `/leads/:id/edit`)**
   * Auto-generates sequential `LMS-0001` IDs via `Counter`.
   * Validates and normalises Indian mobile numbers; blocks duplicates with `409 Conflict`.
   * Regex-escaped search, multi-parameter filtering, server-side pagination, full edit capability, and cascade deletion.
4. **Interaction History Module (`/leads/:id`)**
   * Append-only log recording contact method, summary, response, and updated status while automatically syncing the parent lead.
5. **Follow-Up Management Module (`/followups`)**
   * Computes **Overdue**, **Today**, and **Upcoming** queues strictly in **IST (`Asia/Kolkata`)**, excludes `Converted` leads, and provides one-click **Reschedule** and **Complete** actions (automatically logging an interaction on completion).
6. **Reports & Exports Module (`/reports`)**
   * Period-filterable analytics (overall conversion %, course-wise breakdown, and 6-channel source-wise performance) plus one-click **CSV** and binary **Excel (`.xlsx`)** downloads powered by ExcelJS.

---

## 4. Performance & Production Hardening
* **Frontend Code Splitting:** All authenticated routes use `React.lazy()` + `<Suspense>`, keeping `LoginPage` eager while splitting heavy Recharts bundles into separate chunks (`vite build` completes in ~2.7s).
* **SPA Deep-Link Support:** `client/vercel.json` rewrites all frontend routes to `/index.html` so refreshing `/leads`, `/followups`, or `/reports` never throws `404`.
* **Production Error Handling:** Centralised error middleware suppresses stack traces whenever `NODE_ENV=production` and cleanly formats Mongoose `CastError`, `ValidationError`, and `11000` duplicate errors.
* **Graceful Shutdown:** Handles `SIGINT`, `SIGTERM`, and `unhandledRejection` to close HTTP and MongoDB connections cleanly.

---

## 5. Setup & Deployment Summary
* **Local Development:** `npm run install:all` → configure `server/.env` → `npm run seed:server` → run `npm run dev` in `server/` and `client/`.
* **Local Unified Production:** `npm run start:prod` (builds `client/dist` and serves everything on `http://localhost:5000`).
* **Cloud Production:** MongoDB Atlas (`lms_db`), Render Web Service (`render.yaml`, `rootDir: server`), Vercel (`Root Directory: client`, `VITE_API_BASE_URL` pointing to Render `/api`).