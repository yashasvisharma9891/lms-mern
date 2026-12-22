# Test Cases & Testing Report — Lead Management System (`lms-mern`)

## 1. Automated Test Execution Summary
* **Frameworks:** Jest (`--runInBand`) + Supertest
* **Test Database:** Isolated local MongoDB database `lms_test_db` (guarded so tests refuse to execute against non-test databases)
* **Command:** `npm run test:server` (from root) or `npm test` (from `server/`)
* **Result:** **3/3 Test Suites Passed | 15/15 Automated Integration Tests Passed**

| Test Suite | Tests | Status | Scope Verified |
| :--- | :---: | :---: | :--- |
| `tests/auth.test.js` | 7 | PASS | Health check, valid/invalid login, JWT protection, `/me`, password change, NoSQL injection rejection, validation |
| `tests/leads.test.js` | 5 | PASS | Auto `LMS-0001` IDs, Indian mobile normalisation & `400` validation, duplicate `409 Conflict`, regex-safe search/filters/pagination, append-only interactions & cascade delete |
| `tests/analytics.test.js` | 3 | PASS | IST Overdue/Today/Upcoming buckets, reschedule/complete flows, `$facet` dashboard KPIs, reports JSON, CSV export, binary `.xlsx` (`PK` ZIP header) verification |

---

## 2. Detailed Functional, API & Security Test Cases

| TC ID | Module | Test Scenario | Input / Action | Expected Result | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| TC-01 | Health | API health endpoint check | `GET /api/health` | `200 OK`, JSON `status: "OK"` (exempt from rate limit) | PASS |
| TC-02 | Auth | Valid operator sign-in | Correct `username` & `password` on `POST /api/auth/login` | `200 OK`, JWT token & operator profile returned | PASS |
| TC-03 | Auth | Invalid credentials / NoSQL injection | Wrong password or `{"$ne": ""}` payload \vert{} `401` / `400` rejected cleanly; `$` keys stripped | PASS |
| TC-04 | Auth | Unauthenticated protected route | `GET /api/leads` without `Authorization` header | `401 Unauthorized` | PASS |
| TC-05 | Auth | Public registration disabled | Request `/register` route | `404` / unavailable (single-operator design) | PASS |
| TC-06 | Leads | Create lead with Indian mobile normalisation | Mobile `+91 98111-00001` on `POST /api/leads` | `201 Created`, auto ID `LMS-0001`, normalised `9811100001` | PASS |
| TC-07 | Leads | Reject invalid mobile number | Mobile `12345` on `POST /api/leads` | `400 Bad Request` validation error | PASS |
| TC-08 | Leads | Duplicate mobile detection | Re-submit existing normalised mobile | `409 Conflict` duplicate mobile error | PASS |
| TC-09 | Leads | Regex-safe search, filter & pagination | Search containing special chars `(test)+` + status filter | `200 OK`, no regex crash, accurate paginated list | PASS |
| TC-10 | Interactions | Append-only log + parent sync + cascade delete | Log interaction with `statusAfter`, then delete parent lead | Parent lead status updates; deleting lead deletes child interactions | PASS |
| TC-11 | Follow-ups | IST bucket splitting & Converted exclusion | Seed yesterday/today/tomorrow + Converted leads → `GET /api/followups` | Accurate `overdue`, `today`, `upcoming` counts; Converted excluded | PASS |
| TC-12 | Follow-ups | Reschedule & complete follow-up | `PATCH /reschedule` + `POST /complete` | Moves queue cleanly; completion clears date & logs interaction | PASS |
| TC-13 | Dashboard | `$facet` KPI aggregation | `GET /api/dashboard` | Accurate total, converted, conversion %, pending counts & all 6 statuses | PASS |
| TC-14 | Reports | CSV & Excel (`.xlsx`) downloads | `GET /api/reports/export/csv` & `/export/excel` | `200 OK`, valid `Content-Disposition`, CSV rows & valid `.xlsx` (`PK`) binary | PASS |
| TC-15 | Production | Deep-link SPA refresh & CORS | Refresh `/reports` on Vercel (`F5`); test invalid `/api/unknown` | `/reports` loads with zero `404`; `/api/unknown` returns JSON `404` without stack trace | PASS |

---

## 3. Issues Identified & Resolved During Testing
1. **MongoDB Driver 7.6+ / Mongoose 9 inside Jest VM:** Resolved dynamic `import('os')` handshake failure by passing Node's `os` module via `runtimeAdapters: { os }` in `server/tests/testHelper.js`.
2. **Supertest `.xlsx` Binary Response Parsing:** Added a custom stream-to-`Buffer` `binaryParser` in `server/tests/analytics.test.js` to validate actual `.xlsx` ZIP signatures (`PK`).
3. **Validator Ordering for Sanitised Objects:** Placed `.isString().bail()` ahead of `.trim()` in `server/routes/authRoutes.js` so sanitised operator payloads always fail deterministically with `400`.
4. **Windows `npm --prefix` Working Directory:** Moved `start:prod` inside `server/package.json` so unified local production runs reliably across Windows PowerShell.