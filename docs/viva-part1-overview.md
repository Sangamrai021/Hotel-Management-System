# Viva Prep — Part 1: Project Overview

> How to use this file: read the **Simple version** first (easy to say out loud), then the **Technical version** (use these words when the professor asks deeper questions). Both describe the same system.

---

## 1. What is your project?

**Simple version**
> "It is a hotel management website. Hotels use it to manage rooms, guests, bookings, bills, and payments. There are 4 types of users — Admin, Manager, Receptionist, and Accountant. Admin looks after all hotels; the other three staff work in their own hotel only. The website is live on the internet (Vercel + Render) and also runs locally on my laptop."

**Technical version**
> "It is a full-stack, **multi-tenant Hotel Management System** built on the MERN stack. Staff accounts are divided into four roles — `SuperAdmin` (Admin), `Manager`, `Receptionist`, and `Accountant` — enforced by **role-based access control (RBAC)**. Every operational record is **scoped to a hotel**: non-Admin users are locked to `req.user.hotel`, while `SuperAdmin` has `hotel: null`, manages all hotels and staff accounts, and can filter pages with a hotel selector (`hotelId`). The Express REST API is **hosted on Render**, the React frontend on **Vercel**, with **MongoDB Atlas** as the cloud database; the same codebase also **runs locally** on `localhost:9000` (API) and `localhost:5173` (client)."

**Numbers you can drop if asked**
- 8 MongoDB collections · 9 Express route modules · 4 roles · 7 dashboard KPIs
- 2 seeded hotels (Hotel Himalaya, Hotel Summit) · 7 demo staff accounts
- Live: `https://hotel-management-system-sable-eight.vercel.app` and `https://hotel-management-system-hx4f.onrender.com/health`

**What problem it solves (simple → technical)**
- Simple: stops two people getting the same room, keeps guest records and old bills safe, and shows who is allowed to do what.
- Technical: prevents overlapping bookings with a **MongoDB transaction + compound index**, stores **immutable invoice snapshots**, enforces **RBAC + hotel-scoped authorization**, and provides real-time occupancy/revenue KPIs.

---

## 2. Why did you choose this topic?

**Simple version**
> "Hotels still use notebooks or Excel files. That causes mistakes — double booking, lost guest details, and billing errors. I chose this topic because it is a real-world problem and it lets me show login, roles, booking safety, billing, and deployment in one project."

**Technical version**
> "Hotel operations are a realistic domain with clear **business rules** and **data consistency** requirements: room availability must be checked atomically, status transitions (`Booked → CheckedIn → CheckedOut / Cancelled`) must be controlled, and billing data must remain accurate over time. The domain also scales naturally from a **single-hotel, single-admin** application (my older version) to a **multi-hotel, multi-role** platform, which allowed me to demonstrate authentication, authorization, multi-tenancy, concurrency control, and cloud deployment in one coherent project."

**If asked "What gap did you fill?"**
> "The older version had only one admin and one hotel, no payment collection, and no hotel/staff management. I added 4 roles, hotel isolation, hotel and user management, Cash/Barcode payment collection, and pending-payment KPIs."

---

## 3. Tech stack — what and why

**Simple version (with the real words kept in)**

| Part | What I used | Simple reason |
|---|---|---|
| Frontend (what the user sees) | **React + Vite** | Easy to build pages, fast to run |
| Navigation & data | **React Router + TanStack Query** | Shows the right page to the right role; keeps data fresh with caching and prefetching |
| Backend (server / REST API) | **Node.js (ESM) + Express** | Simple way to write the API and its middleware chain |
| Database | **MongoDB + Mongoose** | Stores data in JSON-like documents; easy to add fields when the project grew |
| Login | **JWT + bcrypt** | JWT keeps the user logged in without server sessions; bcrypt hides passwords safely |
| Safety | **Helmet, rate limit, sanitize, CORS** | Stops common attacks and too many login tries, and controls which websites can call the API |
| Hosting / deployment | **Render, Vercel, MongoDB Atlas** | Cloud hosting so anyone can open it; also runs locally on localhost |

**Technical version**

| Layer | Technology | Justification |
|---|---|---|
| Client | **React 19, Vite 8, React Router 7, TanStack Query 5, Axios, plain CSS** | Component-based UI with `ProtectedRoute` / `RoleRoute` guards; TanStack Query provides caching, hover prefetching, and mutation-driven cache invalidation; Axios interceptor handles global `401` auto-logout. No UI-library dependency keeps the bundle small. |
| Server | **Node.js 20 (ESM), Express 4** | Lightweight REST API with an explicit middleware pipeline (`protect` → `allowRoles` → controller → `errorHandler`), easy to deploy on Render. |
| Database | **MongoDB + Mongoose 8** | Document model suits evolving schemas and immutable billing snapshots; Mongoose supplies schema validation, `ref` population, timestamps, and unique indexes; Atlas replica set supports multi-document transactions. |
| Auth | **`jsonwebtoken` (7-day JWT), `bcryptjs` (10 rounds)** | Stateless authentication avoids server-side session storage; bcrypt is salted and adaptive. Credentials are checked against the `User` collection, `isActive` is enforced, and `lastLogin` is recorded. |
| Security middleware | **`helmet`, `express-mongo-sanitize`, `express-rate-limit`, `cors`** | Security headers, NoSQL operator injection prevention, login brute-force throttling (`10` attempts / `15` min), and configurable multi-origin CORS with Vercel preview support. |
| Deployment | **Render (API), Vercel (client), MongoDB Atlas (DB), `/health` check** | Separate frontend/backend hosting, SPA rewrite on Vercel, health endpoint for monitoring; `VITE_API_URL` and `CORS_ORIGINS` let the same code run on localhost or in the cloud. |

---

## 4. Why MongoDB instead of MySQL? ← high-probability question

**Simple version**
> "I was learning the **MERN stack**, and MongoDB stores data like JSON, so it fits naturally with JavaScript and React. Also my project changed a lot — first it was one hotel and one admin, then 4 roles and many hotels, and payment changed to Cash/Barcode. With MongoDB I could add new fields easily without rewriting the whole database. It also lets me save a **bill snapshot** (guest name, room, price, dates) as one document that never changes later."

**Technical version**
> "MongoDB's **document-oriented schema** allowed the data model to evolve across iterations — adding `hotel`, `role`, `collectedBy`, and invoice snapshot fields without rigid migrations. An **immutable invoice snapshot** is stored naturally as a single denormalized document, avoiding multi-table joins when printing a bill. The model pairs directly with JavaScript/JSON across the MERN stack, and MongoDB Atlas supports **multi-document transactions**, which I use for double-booking prevention."

**Expected challenge: "MySQL enforces foreign keys and normalization — isn't it safer?"**
> "Yes, that is a real **trade-off**. MongoDB does not enforce foreign keys in the database, so I enforce referential integrity in the **application layer**: Mongoose `ObjectId` references with `ref`, **deletion guards** (a hotel with dependent records, a guest with bookings, or a booking with an invoice cannot be deleted), **unique compound indexes** such as `(hotel, email)` and `(hotel, invoiceNumber)`, **atomic updates** (`$inc` for invoice counters, conditional `paymentStatus: { $ne: 'Paid' }` for cash payment claims), and per-record hotel checks returning `403`. My ER diagram still documents the logical 1:N relationships. If the project required heavy relational reporting, MySQL would be a better choice; for this CRUD + snapshot + multi-tenant app, MongoDB's flexibility worked better."

---

## 5. How can this be implemented in the real world?

**Simple version**
> "A hotel owner adds each hotel and creates login accounts for Manager, Receptionist, and Accountant. Every day, reception adds guests and bookings, marks check-in/check-out, makes the bill, and collects money. The dashboard shows how many rooms are full and how much money came in this month. For a real business, I would next connect a **real payment gateway** instead of the manual Barcode step, and add backups and tests."

**Technical version**
> "In a deployment, `SuperAdmin` onboard each `Hotel` document and provisions scoped staff accounts bound to `req.user.hotel`. Front desk operations create `Guest` and `Booking` documents inside a transaction that checks the `(room, status, checkIn, checkOut)` index; status transitions sync `Room.status`; `Invoice` freezes a snapshot and receives an atomic per-hotel sequence number; `Payment` records `collectedBy`, `method`, `transactionId`, and `paidAt`. For production hardening, the **Barcode prototype** would be replaced with a real gateway plus **webhook verification**, JWT would move from `localStorage` to **`HttpOnly` cookies**, an automated test suite and CI would be added, and the app would run on paid hosting tiers with backups and `/health` monitoring."

**Honest limitations to volunteer (shows you know your system)**
- Barcode/QR payment is a **prototype** with manual staff verification; Cash payment works fully.
- QR images come from a public `api.qrserver.com` service.
- JWT is stored in `localStorage` rather than an `HttpOnly` cookie.
- No automated test suite or CI pipeline yet; free-tier hosting has cold-start latency.

---

## 6. How did you use AI? (professor explicitly asked)

**Simple version**
> "I used **OpenCode**, an AI coding agent, with a rules file (`AGENTS.md`) that says: follow the existing style, always keep data scoped to the right hotel, don't add random new features, and show a plan before changing risky parts like login, bookings, and payments. I reviewed every change and tested it myself — for example, I logged in to the live website to check that each hotel's staff see only their own data. I can show the git commit history and the `docs/` folder."

**Technical version**
> "Development was **agent-assisted, not copy-paste**: I directed an OpenCode agent under explicit project constraints in `AGENTS.md` (ESM imports, hotel scoping on every Room/Guest/Booking/Invoice/Payment, fixed API response shapes, no new dependencies, plan-and-approve before touching bookings/payments/auth). Work was broken into small, reviewed commits — e.g. CORS hardening (`0567063`), README/deployment documentation (`f2ff82d`), Hotel Summit seed accounts (`a29722c`), and the generated documentation in `docs/`. After each change I verified behaviour manually against the live Render API (login, hotel scoping, CORS preflight), and I can explain every design decision from the git history and code."

**Rule to remember:** "AI did it" is **not** an acceptable answer. Say *what* the AI did, *why* I asked for it, *how* I constrained and checked it, and *what I personally know about the result*.

---

## Self-test — model answers

1. **Admin manages hotels and staff, rooms, booking, payment — pretty much everything.**
   ✅ Correct. Sharper version: *"Admin is the `SuperAdmin`, the owner of the whole system: manages all hotels and staff accounts and can perform every hotel operation across any hotel. Other roles are limited to their own hotel and their own permissions."*
2. **What is a KPI and what are yours?**
   *KPI = Key Performance Indicator = the main dashboard numbers that tell you how the hotel is doing.* Your 7: **total rooms, occupied rooms, available rooms, total guests, bookings today, revenue this month, pending payments**.
3. **Why MongoDB?**
   *"I was learning MERN and MongoDB stores JSON-like documents that fit JavaScript/React; my project also grew from one admin/one hotel to 4 roles/many hotels and Cash/Barcode payments, so adding fields was easy, and an invoice snapshot fits in one immutable document. The trade-off is no DB-enforced foreign keys, so I enforce links and hotel isolation in application code with guards and indexes."*
4. **What about payment?**
   *"Cash payment works fully. Barcode/QR is an academic prototype: staff enters a transaction ID after the guest pays and verifies it manually. In a real deployment I would integrate a real payment gateway with webhook verification so confirmation is automatic."*

**Golden viva rule:** short answer → one real example from your code → be honest about limits → say what you would improve next.
