# Database Design & Schema — Lead Management System (`lms_db`)

## 1. Database Overview
* **Engine:** MongoDB (Local Community Server for development/testing; MongoDB Atlas M0 `ap-south-1` Mumbai for production)
* **ODM:** Mongoose 9
* **Databases Used:**
  * `lms_db` — Production & development application data
  * `lms_test_db` — Isolated database for Jest + Supertest suites (protected by a non-test DB safety guard)

---

## 2. Entity-Relationship (ER) Overview

```text
+------------------+
|      users       |  (Single-operator account; public registration disabled)
+------------------+
| _id (ObjectId)   |
| name             |
| username (uniq)  |
| password (hash)  |
+------------------+

+------------------+          1 : N          +-----------------------+
|      leads       |------------------------>|     interactions      |
+------------------+   (Cascade Delete on    +-----------------------+
| _id (ObjectId)   |    parent lead removal) | _id (ObjectId)        |
| leadId (uniq)    |                         | lead (Ref -> Lead)    |
| fullName         |                         | method                |
| mobile (uniq)    |                         | summary               |
| course           |                         | response              |
| source           |                         | statusAfter           |
| status           |                         | createdAt / updatedAt |
| nextFollowUpDate |                         +-----------------------+
| createdAt/updAt  |
+------------------+
         ^
         | Auto-increment sequence (LMS-0001, LMS-0002...)
+------------------+
|     counters     |
+------------------+
| _id (String)     |
| seq (Number)     |
+------------------+
```

---

## 3. Collection Schemas

### 3.1 `users` Collection (`server/models/User.js`)
Stores the single authorised operator account seeded via `server/utils/seedAdmin.js`.

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary key (auto-generated) |
| `name` | `String` | Required, trimmed display name |
| `username` | `String` | Required, unique, trimmed, lowercase |
| `password` | `String` | Required, bcrypt-hashed via pre-save hook (never returned in API responses) |
| `createdAt` / `updatedAt` | `Date` | Auto-managed via Mongoose `timestamps: true` |

### 3.2 `leads` Collection (`server/models/Lead.js`)
Core enquiry record with normalised Indian mobile numbers and pipeline tracking.

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary key |
| `leadId` | `String` | Required, unique, auto-generated sequentially (`LMS-0001`, `LMS-0002`, ...) |
| `fullName` | `String` | Required, trimmed |
| `mobile` | `String` | Required, unique, normalised 10-digit Indian mobile format (`+91`/leading `0` stripped); duplicate returns `409 Conflict` |
| `course` | `String` | Required, programme/course of interest |
| `source` | `String` | Required, enquiry source (6 tracked channels, e.g., Google, Instagram, Website, Referral, Walk-in, Other) |
| `status` | `String` | Enum of 6 workflow stages: `New`, `Contacted`, `Interested`, `Follow-up Scheduled`, `Converted`, `Not Interested` |
| `nextFollowUpDate` | `Date` / `null` | Optional IST-aligned next follow-up date (`null` once cleared/completed) |
| `createdAt` / `updatedAt` | `Date` | Auto-managed timestamps |

*(Check `server/models/Lead.js` for any additional optional fields such as `email`, `remarks`, or `notes` and list them here if present.)*

### 3.3 `interactions` Collection (`server/models/Interaction.js`)
Append-only audit log of every counselling call, WhatsApp message, or follow-up touchpoint.

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary key |
| `lead` | `ObjectId` | Required, `ref: 'Lead'`, indexed for fast timeline lookups |
| `method` | `String` | Contact channel (e.g., Call, WhatsApp, Email, Visit) |
| `summary` | `String` | Required interaction notes |
| `response` | `String` | Lead's response / outcome |
| `statusAfter` | `String` | Workflow status applied to the parent lead after this touchpoint |
| `createdAt` / `updatedAt` | `Date` | Auto-managed chronological ordering |

### 3.4 `counters` Collection (`server/models/Counter.js`)
Guarantees atomic, race-free sequential IDs (`LMS-0001`, `LMS-0002`, ...) using MongoDB `findOneAndUpdate` with `$inc`.

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `String` | Sequence identifier (e.g., `leadId`) |
| `seq` | `Number` | Current sequence counter (default `0`, incremented atomically) |

---

## 4. Indexing & Integrity Design
* **Unique Indexes:** `users.username`, `leads.leadId`, `leads.mobile` (enforces duplicate prevention at DB level).
* **Cascade Deletion:** Deleting a lead removes all child documents in `interactions` referencing that lead so no orphan history remains.
* **Append-Only History:** Interactions are created chronologically without overwriting past call logs, while automatically synchronising the parent lead's `status`.
* **IST Day Boundaries:** Follow-up queues (`Overdue`, `Today`, `Upcoming`) compute day boundaries in `Asia/Kolkata` (`UTC+05:30`) via `server/utils/dateHelper.js` and automatically exclude `Converted` leads.