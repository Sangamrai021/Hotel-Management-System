# Viva Prep — Part 9: End-to-End Live Demo + Mock Viva

> This covers the professor's checklist item **"run the app end to end"** — the exact click-through script, what to say at each step, local/cloud commands, and a fallback if the internet fails — followed by a **mixed rapid-fire mock viva** across Parts 1–8.

---

## 1. "Show me your project running end to end" — what the professor wants

**Simple version**
> "They want to see the whole journey in the live app: log in, add or use a room and guest, make a booking, check in, generate the bill, collect payment, and see the dashboard numbers update — plus proof that roles and hotel separation actually work."

**Technical version**
> "A single **end-to-end (E2E) transaction flow** exercising the full stack: React UI → Axios (`VITE_API_URL`) → Express middleware (`protect`, `allowRoles`, `resolveHotelId`) → controllers → MongoDB (transaction, snapshot, atomic counter, atomic payment claim) → React Query cache invalidation → updated UI. Demonstrating both **RBAC** and **hotel scoping** live validates the security design, not just the diagrams."

---

## 2. Before you start — 60-second pre-demo checklist

- [ ] Open the hosted app: `https://hotel-management-system-sable-eight.vercel.app` (or local `http://localhost:5173`).
- [ ] Check API health first: `https://hotel-management-system-hx4f.onrender.com/health` → `{"status":"ok"}` (free tier may wake up in a few seconds — **say this out loud**, it shows you know deployment).
- [ ] Keep `README.md` Demo Login Credentials tab open (or memorise the 4 Hotel Himalaya accounts below).
- [ ] Have a clean browser window / incognito so no stale token interferes.
- [ ] Optional backup: local stack running (`cd server && npm run dev`, `cd client && npm run dev`) in case Wi-Fi drops.

**Demo accounts (Hotel Himalaya + SuperAdmin):**

| Role | Email | Password |
|---|---|---|
| `SuperAdmin` | `superadmin@hotel.com` | `admin123` |
| `Manager` | `manager@hotel.com` | `manager123` |
| `Receptionist` | `reception@hotel.com` | `reception123` |
| `Accountant` | `accounts@hotel.com` | `accounts123` |

---

## 3. The 10-step live demo script (say + click)

| Step | What to do in the UI | What to say (short, technical where needed) |
|---|---|---|
| **1. Health & login** | Open `/health`, then log in as `reception@hotel.com` / `reception123` | *"The API returns `200 {"status":"ok"}`. Login calls `POST /api/auth/login`, checks bcrypt + `isActive`, and returns a 7-day JWT stored in `localStorage`."* |
| **2. Dashboard** | Show the 7 KPI cards | *"KPI = Key Performance Indicator. My dashboard shows 7 hotel-scoped numbers: total rooms, occupied, available, total guests, bookings today, revenue this month, and pending payments."* |
| **3. Role restriction** | Point at navbar (no Hotels/Users menu); try opening `/hotels` or `/users` directly if you want | *"Receptionist cannot see Hotels or Users — enforced by `RoleRoute` in React and `allowRoles('SuperAdmin')` on the API."* |
| **4. Rooms & Guests** | Open Rooms (view only), then Guests → Add a guest (or show existing) | *"Receptionist can view rooms but manages guests. Notice inline validation: phone must be 10 digits starting 97 or 98 — checked on the client **and** by the Mongoose schema."* |
| **5. Create Booking** | Bookings → Add Booking → pick guest + an **Available** room, set check-in/out → Submit | *"This calls `POST /api/bookings` inside a **MongoDB transaction** with the `(room, status, checkIn, checkOut)` index, so two overlapping bookings can't both commit — the second gets `409`. `days` and `totalAmount` are auto-calculated."* |
| **6. Check-in** | Bookings → change status `Booked → CheckedIn` | *"Status transitions are controlled; check-in updates `Room.status` to `Occupied`."* |
| **7. Generate Invoice** | Invoices → Generate invoice for that booking → open Invoice Detail | *"It freezes an **immutable snapshot** — guest name, room, price, dates, total — with a sequential number `INV-YYYY-00001` from an atomic `$inc` counter. If room price changes later, this old bill stays the same."* |
| **8. Print / Save as PDF** | Click Print on Invoice Detail | *"Browser `window.print()` with print-specific CSS — no PDF library needed."* |
| **9. Collect Payment** | Payments → Collect → choose **Cash** → submit; then show a **Barcode** pending payment + Verify | *"Cash marks the invoice `Paid` immediately using an atomic `paymentStatus: { $ne: 'Paid' }` claim and unique `Payment.invoice` index — no double payment. Barcode creates a `Pending` payment with a `transactionId` that staff verifies manually (prototype)."* |
| **10. Dashboard refresh + roles** | Show revenue/pending KPIs changed; log out, log in as `Accountant` (view-only) and `SuperAdmin` (hotel selector + Hotels/Users) | *"React Query invalidated the caches, so KPIs updated without a reload. Accountant has read-only access; `SuperAdmin` can manage hotels/staff and switch hotels via `hotelId`."* |

**Closing line for the demo:**
> *"That's the full flow — authentication, role and hotel checks, transactional booking, immutable billing, payment collection, and live dashboard KPIs — running on React + Vite on Vercel, Express on Render, and MongoDB Atlas."*

---

## 4. Local run commands (if professor asks "can you run it on your laptop?")

```bash
# Terminal 1 — API (http://localhost:9000)
cd server
npm install
cp .env.example .env      # set MONGO_URI (Atlas/replica set), JWT_SECRET
npm run dev               # or npm start

# Terminal 2 — Client (http://localhost:5173)
cd client
npm install
cp .env.example .env      # VITE_API_URL=http://localhost:9000/api
npm run dev
```

- Verify API: `curl http://localhost:9000/health` → `{"status":"ok"}`.
- Seed fresh dev data: `cd server && npm run seed` (2 hotels, 7 users; refuses if data already exists or `NODE_ENV=production`).
- **Never run `npm run seed` on the live DB** — it wipes users & hotels and is blocked in production; live DB already has 9 rooms, 7 guests, 9 bookings, 7 invoices, 7 payments.
- Localhost origins `http://localhost:5173` and `http://localhost:3000` are always allowed by CORS.

---

## 5. If the internet / live site fails during viva — fallback plan

1. Say calmly: *"Render's free tier has a cold start, or the network is slow — let me verify the API health endpoint and switch to the local build."*
2. Show `GET /health`, `git log`, and `docs/viva-part3-design-diagrams.md` (Mermaid diagrams) + `docs/viva-part1-overview.md` to prove the architecture.
3. Run the same 10-step flow on **localhost** if the local MongoDB is available, or walk through the **Create Booking sequence diagram** step by step as the logical E2E trace.
4. Never improvise features that aren't there; be honest about cold starts and prototype limits.

---

## 6. Mock Viva — 20 mixed rapid-fire questions (one-line answers)

| # | Question | Model answer |
|---|---|---|
| 1 | What is your project? | *"Multi-tenant MERN hotel management system with 4 roles, hotel-scoped data, rooms, guests, bookings, invoices, and payments."* |
| 2 | Why this topic? | *"Hotels use notebooks/Excel → double bookings, lost records, billing errors; it demonstrates auth, RBAC, transactions, snapshots, and deployment."* |
| 3 | Name the 4 roles. | *"`SuperAdmin` (Admin), Manager, Receptionist, Accountant."* |
| 4 | What is multi-tenancy? | *"Many hotels on one app, each hotel's data isolated via `hotel` + `resolveHotelId`."* |
| 5 | Why MongoDB over MySQL? | *"MERN/JSON fit, easy schema evolution, snapshot in one document, Atlas transactions; trade-off: no DB foreign keys, enforced in code."* |
| 6 | FR vs NFR? | *"FR = what it does (generate invoice); NFR = how well (2s response, JWT security, transactions)."* |
| 7 | How many KPIs? | *"7: total rooms, occupied, available, total guests, bookings today, revenue this month, pending payments."* |
| 8 | Which diagrams did you make? | *"Use Case, ER, Class, Sequence, Schema (+ Gantt) — behaviour, logic, objects, time flow, physical fields."* |
| 9 | How many actors / classes? | *"4 actors (Admin, Manager, Receptionist, Accountant); 9 classes; 8 MongoDB collections."* |
| 10 | Why is Guest not an actor? | *"No login/role — a data record managed by staff."* |
| 11 | Define 1NF / 2NF / 3NF. | *"Atomic + `_id`; no partial dependency (single `_id` → automatic); no transitive dependency (refs instead of copies)."* |
| 12 | Which collection breaks 3NF and why? | *"`Invoice` — write-once immutable snapshot for unchanged old bills and one-document reads."* |
| 13 | What system did you study in literature review? | *"My older single-admin HMS (`5bd96a4`); gaps: RBAC, multi-hotel, payments, KPI, security."* |
| 14 | Client vs server validation? | *"Client = fast UX; server = authoritative, cannot be bypassed by `curl`/Postman; DB indexes/transactions = final guarantee."* |
| 15 | Why is server-side needed? | *"Browser is untrusted; direct API request with `pricePerNight: -5` is rejected by Mongoose `min: 1` → `400`."* |
| 16 | SQL injection? | *"MongoDB → NoSQL operator injection; blocked by `express-mongo-sanitize`, typed schemas, `ObjectId.isValid()`. MySQL equivalent: prepared statements."* |
| 17 | XSS? | *"React auto-escapes, no `dangerouslySetInnerHTML`, Helmet; remaining risk: JWT in `localStorage` → HttpOnly cookies next."* |
| 18 | `401` vs `403`? | *"`401` = not authenticated / bad token; `403` = authenticated but role or hotel denied."* |
| 19 | What stops double booking / double payment? | *"Transaction + `(room, status, checkIn, checkOut)` index; atomic `paymentStatus: { $ne: 'Paid' }` + unique `Payment.invoice`."* |
| 20 | How did you use AI? | *"OpenCode agent under strict `AGENTS.md` rules, small reviewed commits, manual live testing — I own every design decision."* |

---

## 7. Self-test — model answers

1. **Walk me through the E2E flow in 5 sentences.**
   > *"Log in with JWT → create/check-in a booking inside a MongoDB transaction → generate an immutable invoice snapshot with an atomic sequence number → collect Cash payment with an atomic claim → dashboard KPIs refresh via React Query cache invalidation."*
2. **Which single step proves multi-tenancy live?**
   > *"Log in as a Hotel Himalaya Manager/Receptionist and paste a Hotel Summit room/invoice ID into the URL or an API request — `resolveHotelId` + per-record check returns `403 Access denied`."*
3. **API health fails in the viva room — what do you do?**
   > *"Explain Render free-tier cold start, verify `/health`, fall back to localhost or the sequence diagram in `docs/viva-part3-design-diagrams.md`, and never invent features."*

---

**Golden viva rule:** short answer → one real example from your code or live app → be honest about limits → say what you would improve next.
