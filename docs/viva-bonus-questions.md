# Viva Prep — Bonus Questions (Beyond the 15-Point Checklist)

> Extra questions a professor may ask to test depth, edge cases, and whether you understand your own code. Every answer is verified against the implementation. Use the same rule as Parts 1–9: **short answer → real code example → honest limit → next improvement**.

---

## A. Tricky business-logic "what ifs" ⭐ highest probability

**Q1. Room price is Rs 5,000 when a guest books, and you raise it to Rs 7,000 before invoicing. What price appears on the bill?**
> *"Rs 5,000. `Booking` copies `roomDoc.pricePerNight` at creation and computes `days` and `totalAmount` in a pre-save hook; `Invoice` then copies `booking.pricePerNight` into its frozen snapshot. So later price changes never affect an existing booking or bill."*

**Q2. Two hotels have a guest with the same email. Is that allowed?**
> *"Yes — uniqueness is `(hotel, email)` on `Guest`, not global email. Guest records are tenant-scoped; only `User.email` and `Hotel.email` are globally unique because logins and hotels are global."*

**Q3. A booking has an unpaid invoice — can it be cancelled? What if the invoice is Paid?**
> *"Cancellation is allowed while there is no paid invoice and no paid payment; if `Invoice.exists({ paymentStatus: 'Paid' })` or a `Paid` payment exists, the controller blocks cancellation so money and billing stay consistent. Deleting a booking with any invoice or payment is always blocked."*

**Q4. Why do you do `Room.updateOne({ $inc: { bookingVersion: 1 } })` inside the booking transaction?** ⭐ impressive detail
> *"To force a **write conflict** on the room document. With only an availability read inside the transaction, two concurrent bookings for the same room could both read 'available' before either commits. Touching the room makes the second transaction conflict and abort, so only one booking succeeds (`409`)."*

**Q5. Admin tries to delete Hotel Himalaya while it still has rooms and staff. What happens?**
> *"Blocked by the deletion guard in `hotelController` — it checks dependent users, rooms, guests, bookings, invoices, and payments and returns an error. This is my application-layer equivalent of `ON DELETE RESTRICT` in MySQL."*

**Q6. A Manager appends `?hotelId=<Hotel-Summit-ID>` to a GET request. What happens?**
> *"Ignored for non-Admin roles — `resolveHotelId(req)` always returns `req.user.hotel` for Manager/Receptionist/Accountant. Only `SuperAdmin` can supply `hotelId`, and it must pass `ObjectId.isValid()` or return `400`."*

**Q7. Two hotels generate an invoice at the exact same millisecond — can both get `INV-2026-00001`?**
> *"No. `InvoiceCounter` uses `_id = '<hotelId>-<year>'` with atomic `$inc`, so counters are per hotel-year, and `(hotel, invoiceNumber)` is a unique index as the final guarantee."*

**Q8. Why does `Payment` store both `invoice` and `booking`?**
> *"`invoice` is the authoritative link with a unique index (one payment per invoice); `booking` is a **denormalised FK** for convenient booking-based queries and reports — it's an ID copy, not duplicated business data."*

---

## B. Architecture, performance & deployment

**Q9. Why Vercel + Render separately instead of serving React from Express?**
> *"Static React assets are cheap to serve on Vercel's CDN with SPA rewrites, while the Express API scales independently on Render with `/health` monitoring. It also reflects real-world frontend/backend separation — the trade-off is CORS configuration, which I handle with `CORS_ORIGINS` and preflight."*

**Q10. Render free tier sleeps — what happens on the first request in viva?**
> *"A cold start of a few seconds before `/health` returns `200`. I check `/health` first, tell the professor it's the free-tier wake-up, and have a localhost fallback. In production I'd use a paid tier or an uptime ping."*

**Q11. Why TanStack Query instead of plain `useEffect` + `fetch`?**
> *"It gives caching, request deduplication, hover prefetching, and **cache invalidation after mutations** — so after creating a booking I invalidate bookings, rooms, and dashboard queries and all numbers refresh without manual refetching."*

**Q12. Why `VITE_API_URL` must end with `/api`?**
> *"Axios uses it as `baseURL` and every call omits `/api` (e.g. `/auth/login`). If `/api` is missing, requests hit `/auth/login` instead of `/api/auth/login`; Vite bakes this in at **build time**, so Vercel must be redeployed after changing it."*

**Q13. How would you add a 5th role, e.g. Housekeeping?**
> *"Add to the `User.role` enum, add `allowRoles(...)` on the intended routes, add a `RoleRoute` entry and menu visibility in `client/src/App.jsx`, write any controller guards, and update `docs/requirements.md` + Use Case/Class diagrams."*

**Q14. How would the system handle 100 hotels and heavy concurrent bookings?**
> *"Stateless JWT lets the API scale horizontally; hotel-scoped indexes keep queries bounded; pagination limits payload size; transactions + `$inc` counters keep bookings and invoice numbers safe; Atlas handles connection pooling and replication."*

**Q15. If `JWT_SECRET` leaked, what is the impact and the fix?**
> *"An attacker could forge tokens for any user/role. Fix: rotate `JWT_SECRET` and redeploy — all existing tokens immediately become invalid (`jwt.verify` fails → `401`). For production, short-lived access tokens + refresh tokens would reduce exposure."*

---

## C. MongoDB depth (professor likes this)

**Q16. Why `ObjectId` primary keys instead of MySQL-style auto-increment integers?**
> *"`ObjectId` is generated client-side by Mongoose/driver, so no central counter or extra round-trip is needed and it works across sharded clusters. Sequential numbering is only needed for business-facing invoice numbers, which is why I have `InvoiceCounter`."*

**Q17. Why do you need MongoDB Atlas / a replica set for your booking transaction?**
> *"Multi-document ACID transactions require a **replica set** (Atlas provides one) — standalone MongoDB doesn't support them. Transactions rely on the oplog and majority write concern to commit or abort atomically."*

**Q18. `populate()`, `$lookup`, or embedding — how do you decide?**
> *"I use `ObjectId` + `populate()` for operational reads where I want live guest/room data; `$lookup` for aggregation pipelines; and **embedding** only for `Invoice`, where a frozen, self-contained snapshot is required and a single read beats four `populate()` calls."*

**Q19. Why is the booking index ordered `(room, status, checkIn, checkOut)`?**
> *"Equality fields first (`room`, `status`) then range/date fields (`checkIn`, `checkOut`), matching the `isRoomAvailable()` query — an ESR (Equality, Sort, Range) friendly order so MongoDB checks overlapping bookings efficiently."*

**Q20. What does `timestamps: true` give you, and why does it matter?**
> *"Automatic `createdAt` and `updatedAt` on every document — used for auditability (`lastLogin`, `paidAt`), sorting newest-first, and the `bookingsToday` / monthly revenue dashboard queries."*

---

## D. Process, evidence & academic integrity

**Q21. "Show me your AI plan/spec documents — what did you actually give the agent?"** ⭐ explicitly on checklist
> *"The project's `AGENTS.md` is the standing spec: no new features unless asked, hotel scoping on every Room/Guest/Booking/Invoice/Payment, ESM imports, no new dependencies, no API shape changes, and plan-then-approve before touching auth/bookings/payments. I gave step-by-step tasks, reviewed each diff, and verified results against the live API — visible in git commits `0567063`, `f2ff82d`, `a29722c` and the `docs/` files."*

**Q22. Which requirement was hardest to implement, and why?**
> *"FR4 double-booking prevention — a simple find-then-insert has a race condition under concurrency. I solved it with a MongoDB transaction plus touching the room's `bookingVersion` and the `(room, status, checkIn, checkOut)` index; FR8 hotel scoping was also repetitive because every controller needs explicit checks."*

**Q23. If you had two more weeks, what would you change?**
> *"Replace the Barcode prototype with a real payment gateway + webhook verification, move JWT to `HttpOnly` cookies, add integration tests for transactions and role guards in CI, and fix the two stale doc links in `README.md`."*

**Q24. Can you map one requirement to code to diagram, live?**
> *"FR4 → `server/routes/bookingRoutes.js` (`allowRoles`) → `bookingController.js` (transaction + `isRoomAvailable`) → `server/models/Booking.js` (compound index) → Use Case 'Manage Bookings', ER `Booking 1:0..1 Invoice`, Sequence 'Create Booking'."*

---

## Highest-value 5 to memorise tonight

| # | Topic | Why it impresses |
|---|---|---|
| **Q4** | `bookingVersion` write conflict | Shows you understand *why* a read-only transaction isn't enough |
| **Q1** | Price frozen at booking, not invoice time | Proves point-in-time pricing + snapshot design |
| **Q7** | Per-hotel-year atomic invoice counter | Explains concurrency on sequential numbers |
| **Q17** | Replica set needed for transactions | Real MongoDB operational knowledge |
| **Q21** | AI process with `AGENTS.md` + git evidence | Directly answers the professor's explicit AI requirement |

---

**Golden viva rule:** short answer → one real example from your code → be honest about limits → say what you would improve next.
