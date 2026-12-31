# Viva Prep — Part 2: Requirements Gathering + FR & NFR

> Same format as Part 1: **Simple version** first (easy to say out loud), then **Technical version** (use these words when the professor pushes deeper). Full formal requirements live in `docs/requirements.md`.

---

## 1. What is requirements gathering, and how did you do it?

**Simple version**
> "Requirements gathering means finding out **what the system must do** (Functional Requirements) and **how well it must work** (Non-Functional Requirements). I did it in steps: first I studied my older single-admin version and wrote down what it already did. Then I found the gaps for a real multi-hotel setup — 4 roles, many hotels, hotel and staff management, and payment collection. I wrote these as 13 functional and 12 non-functional requirements in `docs/requirements.md`, then checked them while building and testing the system on localhost and on the live Render/Vercel hosting. I also mapped the same requirements to my Use Case, ER, Class, and Gantt diagrams."

**Technical version**
> "Requirements were gathered **iteratively from an existing baseline** rather than through formal client interviews (this was an academic project). I inventoried the legacy single-admin, single-hotel build, compared it with real hotel operations and multi-hotel usage, and identified gaps: **RBAC** with 4 roles, **multi-tenant hotel scoping**, Hotel and User CRUD, Cash/Barcode **payment collection**, and a `pendingPayments` dashboard KPI. Each gap was formalised as numbered **FR1–FR13** and **NFR1–NFR12** in `docs/requirements.md`. I validated them during implementation by testing JWT login and hotel scoping against the live **Render API**, verifying **CORS preflight** from the Vercel origin, and tightening rules where testing exposed weaknesses (for example, blocking cancellation of a paid booking and adding deletion guards). The same requirements are traceable to the Use Case, ER, Class, and Gantt diagrams."

**Honest answer if asked "Did you interview a real hotel?"**
> "No formal client interviews — I derived the requirements from the hotel workflow and from the gaps in my older version, and documented exactly what changed in the revision notes in `docs/requirements.md`."

---

## 2. Functional Requirements — "what the system does"

**Simple version**
> "Functional requirements are the **features and actions**: what each role can do, what the API does, and what rules must be followed."

**Technical version**
> "Functional requirements specify the **behaviour and business rules** of the system — role-permitted operations, REST API endpoints, validation rules, state transitions, and data guarantees."

### Your 13 Functional Requirements (Simple → Technical in one line each)

| ID | Simple wording | Technical keywords to include |
|---|---|---|
| **FR1** | Login for all 4 staff roles with password hiding, logout, profile and password change | **JWT** (7-day), **bcrypt** hashing, `isActive` check, `lastLogin`, login rate limiting, client-side token clear |
| **FR2** | Add/update/delete/view rooms with search, filter and pagination | Admin & Manager CRUD, Receptionist view; `roomNumber` unique per hotel; deletion blocked when active bookings exist; `Standard/Deluxe/Suite`, `Available/Occupied` |
| **FR3** | Manage guest records with validation, search and booking history | Required/enum/regex validation on name, email, phone, ID number; unique `(hotel, email)`; `getGuestBookingHistory`; deletion guard |
| **FR4** | Record bookings without double booking and update room status | **MongoDB transaction** + compound index `(room, status, checkIn, checkOut)`; valid status transitions `Booked → CheckedIn → CheckedOut / Cancelled`; no past check-in; cannot cancel a paid booking |
| **FR5** | Auto-calc bill and generate a fixed invoice that can be printed | `days`, `totalAmount`, **immutable snapshot**, sequential `INV-YYYY-00001` via atomic counter, one invoice per booking, all 4 roles view/search, Print / Save as PDF via `window.print()` |
| **FR6** | Dashboard numbers for the hotel | **7 KPIs**: total rooms, occupied rooms, available rooms, total guests, bookings today, revenue this month, **pending payments**; hotel-scoped, Admin hotel selector |
| **FR7** | Different permissions for the 4 roles | **RBAC** via `allowRoles(...)` middleware on API + `RoleRoute` guards in React + Access Denied screen |
| **FR8** | Keep each hotel's data separate | **Multi-tenancy**: `req.user.hotel` for non-Admin, optional `hotelId` query for `SuperAdmin`, enforced in every controller |
| **FR9** | Admin adds and removes hotels | Hotel CRUD (`SuperAdmin` only), deletion blocked while dependent users/rooms/guests/bookings/invoices/payments exist |
| **FR10** | Admin creates and manages staff accounts | User CRUD + `toggleUserStatus`, role & hotel assignment, unique email, guardrails against self-deletion/demoting SuperAdmin |
| **FR11** | Collect and verify payments | `Cash` (immediate `Paid`) or `Barcode` (pending → manual verification), `collectedBy`, one payment per invoice, payment summary & method breakdown |
| **FR12** | Edit your own profile and password | `getMe`, `updateProfile`, `changePassword` (current password verified, min 8 chars) |
| **FR13** | Protect the API and handle errors cleanly | Helmet, `express-mongo-sanitize`, rate limit, multi-origin CORS, centralized `errorHandler`, `401` auto-logout, `GET /health` |

**The 3 to explain deepest if challenged**
1. **FR4 — double booking:** two concurrent requests both check availability; without a transaction both could book the same room. The transaction + `(room, status, checkIn, checkOut)` index makes the second one fail.
2. **FR5 — immutable invoice:** room price can change later, but the bill keeps `guestName`, `roomNumber`, `roomType`, `pricePerNight`, `totalAmount` frozen at generation, so old bills stay accurate.
3. **FR11 — no double payment:** `Payment.invoice` is unique and cash collection uses an atomic `paymentStatus: { $ne: "Paid" }` claim, so two staff cannot collect the same invoice twice.

---

## 3. Non-Functional Requirements — "how well the system works"

**Simple version**
> "Non-functional requirements are the **quality standards** — speed, security, reliability, ease of use, clean code, and correct data. They don't add a new feature; they say how well the features must run."

**Technical version**
> "Non-functional requirements define the **quality attributes and performance standards** of the architecture: latency, availability, security controls, usability, maintainability, data integrity, scalability, concurrency control, auditability, deployability, error recovery, and tenant isolation."

### Your 12 Non-Functional Requirements (Simple → Technical in one line each)

| ID | Simple wording | Technical keywords to include |
|---|---|---|
| **NFR1** | Fast pages and fast API replies | ~2s CRUD response, ~3s page load; pagination (10/page), MongoDB indexes, **TanStack Query caching + prefetching** |
| **NFR2** | Keeps working reliably in the cloud | **Render + Vercel + MongoDB Atlas**, `GET /health` health check, transactions/atomic updates, free-tier cold start accepted |
| **NFR3** | Secure login and protected data | JWT, bcrypt (10 rounds), rate limit (10/15 min), Helmet, `express-mongo-sanitize`, CORS, `allowRoles` + `resolveHotelId`, password excluded via `.select("-password")`, `401` auto-logout |
| **NFR4** | Easy to use for all 4 roles | Responsive role-aware UI, permitted menus only, skeletons, inline validation, confirmation modals, password toggle, printable invoice |
| **NFR5** | Clean code that is easy to change | Layered **MVC**: `models/`, `controllers/`, `routes/`, `middleware/`, `utils/`, `config/`; client `pages/`, `components/`, `hooks/`, `context/`, `api/`; centralized constants, `AGENTS.md` |
| **NFR6** | Data stays correct and consistent | Mongoose schema validation (required, enum, regex, min), unique indexes, derived `days`/`totalAmount`/room status, deletion guards, immutable invoice snapshots |
| **NFR7** | Handles growth and many hotels | **Stateless JWT** (no server sessions → horizontally scalable), hotel-scoped indexes, bounded page sizes |
| **NFR8** | Safe when two users act at the same time | MongoDB transaction + compound index for bookings, atomic `$inc` invoice counter, atomic `paymentStatus: { $ne: "Paid" }` claim |
| **NFR9** | Can trace who did what and when | `createdAt`/`updatedAt`, `lastLogin`, `collectedBy`, `paidAt`, `transactionId`, immutable invoice snapshots |
| **NFR10** | Runs on localhost and cloud without code changes | Env config (`MONGO_URI`, `JWT_SECRET`, `CORS_ORIGINS`, `VITE_API_URL`), `.env.example`, Vercel SPA rewrite |
| **NFR11** | Clear errors instead of crashes | `asyncHandler` forwards async errors; centralized `errorHandler` maps ValidationError/CastError/`11000`/JWT errors to JSON `{ message }`; client loading/empty/error states |
| **NFR12** | No leaking another hotel's data | `resolveHotelId` + per-record hotel checks return `403` on foreign IDs; password hashes never returned |

---

## 4. One-liners the professor may ask directly

| Question | Simple + technical answer |
|---|---|
| **FR vs NFR?** | *"FR = what the system does (features and rules); NFR = how well it does it (speed, security, reliability)."* |
| **Example of each?** | *"FR: generate an invoice for a booking. NFR: invoice snapshot is immutable, API responds within 2 seconds, protected routes require JWT."* |
| **Which requirement changed most from the old version?** | *"Authentication and permissions — from one Admin to 4 roles with hotel scoping (FR1, FR7, FR8)."* |
| **What did you add to the dashboard?** | *"A 7th KPI: pending payments, i.e. unpaid invoices (FR6)."* |
| **Why is 'double-booking prevention' an FR and 'transaction safety' an NFR?** | *"Preventing double booking is a feature/rule (FR4); using transactions and atomic updates to make it safe under concurrent requests is a quality/concurrency attribute (NFR8)."* |

---

## Self-test — model answers

1. **FR vs NFR + one example of each:** *"Functional = what the system does, e.g. generate an invoice (FR5). Non-functional = how well it works, e.g. respond within 2 seconds with caching (NFR1), or protect all routes with JWT (NFR3)."*
2. **Any 4 of the 7 KPIs + what KPI means:** *"KPI = Key Performance Indicator, the main dashboard numbers: total rooms, occupied rooms, available rooms, total guests, bookings today, revenue this month, pending payments."*
3. **Which requirement stops double booking, and how?** *"FR4, enforced with NFR8: a MongoDB transaction plus the compound index `(room, status, checkIn, checkOut)`, so two overlapping bookings for the same room cannot both commit."*
4. **How did you gather requirements / interview a client?** *"No formal client interviews; I started from my older single-admin version, identified gaps for a multi-hotel role-based system, wrote FR1–FR13 and NFR1–NFR12 in `docs/requirements.md`, and verified them by implementing and testing on localhost and the live deployment."*
