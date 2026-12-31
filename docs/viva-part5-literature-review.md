# Viva Prep — Part 5: Literature Review

> Same format as Parts 1–4: **Simple version** first (easy to say out loud), then **Technical version** (use these words when the professor pushes deeper). Ends with **self-generated viva Q&A** (questions + model answers). Gaps and fixes are also recorded in `docs/requirements.md` (Revision Notes).

---

## 1. "What is a literature review?"

**Simple version**
> "A literature review means studying an existing system or earlier work, finding what is missing or weak in it, and then explaining how your project fixes those gaps."

**Technical version**
> "A literature review is a **comparative analysis of a baseline system and related approaches** to identify limitations — functional gaps, security weaknesses, scalability issues — and to justify the design decisions of the new system. In this project the baseline is my **older single-admin version** of HMS, compared against the workflow of a real multi-hotel, multi-role operation."

**Honest line if asked "Did you read research papers?"**
> "No formal published-paper survey — this was an implementation-focused project. My review was a **comparative study of my earlier HMS version and standard hotel workflows**, and I documented the gaps and fixes explicitly in `docs/requirements.md` (Revision Notes) and the Gantt chart."

---

## 2. "Which system did you study?"

**Simple version**
> "I studied my **older version of this same system** — one Admin login, one hotel, with rooms, guests, bookings, invoices, and a dashboard. That was my starting point (first commit `5bd96a4`). I compared it with how a hotel chain with multiple hotels and different staff roles actually needs to work."

**Technical version**
> "The baseline was the **legacy single-admin, single-hotel MERN build** (commit `5bd96a4`, *"feat: complete Hotel Management System with MERN stack"*): 5 Mongoose models — `Admin` (`_id`, `email`, `password`, `createdAt`), `Room`, `Guest`, `Bookings`, and `Invoices` — JWT + bcrypt auth, room/guest CRUD with search/filter/pagination, transactional double-booking prevention, status transitions, immutable invoice snapshots with browser Print/PDF, and a **6-KPI dashboard**. I evaluated it against **role separation, multi-hotel data isolation, payment handling, security hardening, and concurrency** requirements of a real hotel operation."

### What already worked in the old version (be honest — don't claim it was broken)
- JWT + bcrypt login for a single `Admin` account.
- Room, Guest, Booking, and Invoice CRUD with search, filter, and pagination.
- Transaction-based double-booking prevention and status transitions.
- **Immutable invoice snapshots** + Print / Save as PDF.
- 6 dashboard KPIs (total rooms, occupied, available, total guests, bookings today, revenue this month).

> *Saying this first makes your gap analysis credible: the new version is an **evolution**, not a rewrite from scratch.*

---

## 3. "What gaps were there, and how did you fill them?" ← the core table

| # | Gap in the older system | How I filled it | Where it lives |
|---|---|---|---|
| 1 | **One Admin for everything** — no separation of duties; front desk could do every operation | Added **4 roles (RBAC)**: `SuperAdmin`, `Manager`, `Receptionist`, `Accountant`, with `allowRoles` on API + `RoleRoute` in UI | FR1, FR7 · `server/routes/*.js` · `client/src/App.jsx` |
| 2 | **Single hotel only** — no `Hotel` collection, no way to add hotels or assign staff | Added **`Hotel` collection**, hotel management (Admin only), `hotel` ref on every operational record, `resolveHotelId` scoping + Admin hotel selector | FR8, FR9 · `server/utils/scope.js` · `docs/viva-part3-design-diagrams.md` |
| 3 | **No staff account management** — only one seeded admin | Added **`User` collection** replacing `Admin`, with `role`, `hotel`, `isActive`, `lastLogin`; Admin creates/edits/deactivates staff and resets passwords | FR10 · `server/controllers/userController.js` |
| 4 | **No payment lifecycle** — invoices could be generated/printed but no money collection or audit | Added **`Payment` collection**: Cash (instant `Paid`) + Barcode/QR prototype (pending → manual verification), `collectedBy`, one payment per invoice, payment summary | FR11 · `server/controllers/paymentController.js` · commit `c6df940` |
| 5 | **Dashboard missed unpaid bills** — 6 KPIs only | Added **7th KPI `pendingPayments`** (unpaid invoices) + hotel-scoped stats | FR6 · `server/controllers/dashboardController.js` |
| 6 | **Weak production security** — no headers/sanitize/rate limit/CORS config/central error handler | Added **Helmet, `express-mongo-sanitize`, login rate limit (10/15 min), multi-origin CORS, `asyncHandler`, `errorHandler`, `401` auto-logout** | FR13, NFR3, NFR11 · `server/server.js`, `server/middleware/` · commit `0567063` |
| 7 | **Concurrency & integrity risks** under multiple simultaneous users | **MongoDB transaction + compound index** `(room, status, checkIn, checkOut)` for booking, atomic `$inc` invoice counter (`InvoiceCounter`), atomic `paymentStatus: { $ne: "Paid" }` cash claim, **deletion guards** on hotel/guest/room/booking | FR4, FR5, NFR6, NFR8 · `server/controllers/*.js`, `server/models/*.js` |
| 8 | **Plain UI, no caching/responsive layout** | **TanStack Query** caching/prefetching/invalidation, role-based navbar, mobile collapsible menu, skeletons, inline validation, confirmation modals, print styles | NFR1, NFR4 · `client/src/` |

### Old vs New at a glance

| Aspect | Old version (`5bd96a4`) | Current system |
|---|---|---|
| Collections / models | 5 (`Admin`, `Room`, `Guest`, `Bookings`, `Invoices`) | 8 (`Hotel`, `User`, `Room`, `Guest`, `Booking`, `Invoice`, `Payment`, `InvoiceCounter`) |
| Login accounts | 1 `Admin` account | `User` with 4 roles, scoped to a hotel |
| Hotels | Implicit single hotel | Multi-tenant, Admin-managed `Hotel` documents |
| Payment | None | Cash + Barcode prototype with verification |
| Dashboard KPIs | 6 | 7 (+ `pendingPayments`) |
| Security middleware | JWT + bcrypt only | + Helmet, sanitize, rate limit, CORS, central error handler |
| Hosting | Local / initial Render | Render API + Vercel client + MongoDB Atlas, `/health` |

**Short viva answer (30 seconds):**
> *"I studied my older single-admin HMS and compared it with a real multi-hotel workflow. The old version already had login, rooms, guests, bookings, invoice snapshots, and 6 KPIs. The main gaps were: only one admin with all powers, no hotel or staff management, no payment collection, no pending-payments KPI, and weaker security/concurrency controls. I filled them by adding 4 roles with RBAC, hotel-scoped multi-tenancy, Hotel and User management, Cash/Barcode payments with verification, a 7th KPI, security middleware, and transaction-based booking integrity. I documented every gap-to-fix mapping in `docs/requirements.md` and the Gantt chart."*

---

## 4. Why this review is valid (defend it if challenged)

**Simple:** *"I didn't guess the gaps — I found them by actually running and upgrading my own older system, then testing the new one on localhost and on the live hosted API."*

**Technical:** *"The gap analysis is grounded in a working baseline (commit `5bd96a4`) and verified through implementation and live testing: JWT login and hotel scoping against the Render-hosted API, CORS preflight from the Vercel origin, and manual checks of booking/payment guards. The resulting requirements are traceable across `docs/requirements.md`, the Use Case Diagram, the ER/Schema design, the 9-class diagram, and the Gantt timeline."*

**Evidence you can show in viva:**
- `git log --oneline` — baseline `5bd96a4` → security/payment/doc commits `c6df940`, `0567063`, `f2ff82d`, `a29722c`.
- `docs/requirements.md` — FR1–FR13, NFR1–NFR12, and Revision Notes.
- `docs/viva-part3-design-diagrams.md` — diagrams matching the new requirements.

---

## 5. Self-Generated Viva Q&A (Questions + Model Answers)

### Q1. What is a literature review?
> *"Studying an existing system or earlier work, finding its gaps or weaknesses, and explaining how your project fills them."*

### Q2. Which system did you study?
> *"My older single-admin, single-hotel version of HMS — first commit `5bd96a4` — with one `Admin` collection plus `Room`, `Guest`, `Bookings`, and `Invoices`, JWT + bcrypt login, transactional double-booking prevention, invoice snapshots with Print/PDF, and a 6-KPI dashboard."*

### Q3. Did you read published research papers or interview a hotel?
> *"No formal paper survey or client interviews — this was an academic, implementation-focused project. I did a comparative study of my earlier build and standard hotel workflows, and documented the gap-to-fix mapping in `docs/requirements.md` (Revision Notes)."*

### Q4. What were the 3 main gaps you found?
> *"No RBAC (one Admin did everything), no multi-hotel isolation or hotel/staff management, and no payment collection."*

### Q5. List 3 more gaps beyond those.
> *"Dashboard missed pending payments (only 6 KPIs), missing security middleware (Helmet, sanitize, rate limit, CORS config, central error handler), and weaker concurrency/integrity guards for invoices and payments."*

### Q6. What did the old version already do well?
> *"It wasn't broken — it already had JWT/bcrypt login, room and guest CRUD, transactional double-booking prevention, immutable invoice snapshots with browser Print/PDF, and 6 dashboard KPIs. My work was to evolve it into a multi-hotel, multi-role system."*

### Q7. What is the difference between your old `Admin` collection and the current `User` collection?
> *"Old `Admin` was one login account with 4 fields: `_id`, `email`, `password`, `createdAt` — no role, hotel, status, or activity tracking. Current `User` stores all 4 staff roles in one collection with 11 fields: `_id`, `name`, `email`, `password`, `role`, `hotel`, `phone`, `isActive`, `lastLogin`, `createdAt`, `updatedAt`. Admin is now the `SuperAdmin` role inside `User`, not a separate collection — and `Guest` remains the hotel customer with no login."*

### Q8. How did you fill the multi-hotel gap?
> *"Added a `Hotel` collection, a `hotel` ObjectId reference on every operational record, `resolveHotelId` in every controller to lock non-Admin staff to `req.user.hotel`, and a hotel selector for `SuperAdmin`."*

### Q9. Give one gap → fix pair involving security, and name the mechanism.
> *"Gap: no role separation and no production security middleware. Fix: JWT `protect`, `allowRoles(...)` on every protected route, `resolveHotelId` + per-record `403` checks, plus `helmet`, `express-mongo-sanitize`, login rate limiting (10/15 min), configurable CORS, and `401` auto-logout."*

### Q10. Give one gap → fix pair involving concurrency, and name the mechanism.
> *"Gap: two users booking the same room or collecting the same invoice twice. Fix: MongoDB transaction + compound index `(room, status, checkIn, checkOut)` for bookings, atomic `$inc` on `InvoiceCounter` for invoice numbers, and an atomic `paymentStatus: { $ne: 'Paid' }` claim plus unique `Payment.invoice` index."*

### Q11. Why is your literature review valid without published papers?
> *"It is grounded in a working baseline in git (`5bd96a4`), compared against the hotel workflow, and verified through implementation and manual testing on localhost and the live Render/Vercel deployment — every gap maps to a numbered requirement and a diagram."*

### Q12. Did you copy another project?
> *"No — I built on my own earlier version and upgraded it; all changes are visible in the git history and revision notes."*

### Q13. Which requirement changed the most from the old version?
> *"Authentication and permissions — from one Admin to 4 roles with hotel scoping (FR1, FR7, FR8)."*

### Q14. What would you improve in the review if you had more time?
> *"Compare 2–3 published hotel-management systems or open-source projects in a proper comparison table (features, auth model, database), and add a short formal requirements-elicitation questionnaire from a real hotel."*

---

## Self-test — model answers

1. **Which system did you study, and 3 gaps?**
   > *"My older single-admin HMS (`5bd96a4`): gaps were (1) one Admin with all powers, (2) single hotel with no hotel/staff management or isolation, (3) no payment collection."*

2. **Difference between old `Admin` and current `User`?**
   > *"Old `Admin` = one account (`_id`, `email`, `password`, `createdAt`). Current `User` = all 4 staff roles with `role`, `hotel`, `isActive`, `lastLogin`, bcrypt password, `.select('-password')` — Admin is now the `SuperAdmin` role."*

3. **One security or concurrency gap → fix + mechanism?**
   > *"Security: no RBAC/middleware → added `protect`, `allowRoles`, `resolveHotelId` + `403` checks, Helmet, sanitize, rate limit, CORS. Concurrency: double booking/double payment → MongoDB transaction + `(room, status, checkIn, checkOut)` index, `$inc` invoice counter, atomic `paymentStatus: { $ne: 'Paid' }` claim."*

---

**Memory hook:** *"Old = one Admin, one hotel, 6 KPIs, invoices only → New = `User` with 4 roles, hotel-scoped multi-tenancy, payments, 7 KPIs, secured with middleware and transactions."*
