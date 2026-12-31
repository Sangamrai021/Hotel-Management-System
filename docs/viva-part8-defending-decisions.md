# Viva Prep — Part 8: Defending Your Decisions When Challenged

> Same format as Parts 1–7: **Simple version** first (easy to say out loud), then **Technical version** (use these words when the professor pushes deeper). This file is mainly **self-generated viva Q&A** — likely professor traps with short, calm comebacks — followed by a rapid-fire self-test with model answers.

---

## 1. The 4-step formula for ANY challenge

When the professor says *"Why did you do it this way?"* or *"Isn't that wrong?"*, don't panic and don't argue. Use this:

1. **Acknowledge** — *"Yes, that's a valid point / that's a real trade-off."*
2. **Your reason** — *"I chose it because [requirement / constraint]."*
3. **Evidence from your code** — *"For example, in [file] I do [exact mechanism]."*
4. **Improvement / limit** — *"If this went to production, I would add [next step]."*

> **Golden rule:** never say *"I don't know"* as a full stop, and never say *"AI did it"*. Say *"That's a limitation I'm aware of, and here's how I would address it."*

---

## 2. Pressure rescue lines (if you blank out)

- *"Let me separate that into the requirement and the mechanism."*
- *"That's a trade-off I accepted — the reason was [requirement], and the improvement would be [next step]."*
- *"In MySQL terms, that's the equivalent of [foreign key / snapshot table / prepared statement]."*
- *"You can verify that in [file] — for example [exact line/rule]."*

---

## 3. "Never say → Say instead"

| ❌ Never say | ✅ Say instead |
|---|---|
| "AI did it." | "I directed an agent with strict rules, reviewed each commit, and tested the result." |
| "I don't know." (full stop) | "That's a current limitation; here's how I would solve it in production." |
| "MongoDB has no SQL so no injection." | "No classic SQL injection, but NoSQL operator injection is blocked by sanitize + schemas." |
| "All my data is nested for speed." | "Operational collections are 3NF with references; only `Invoice` is a frozen snapshot." |
| "Payment is fully done." | "Cash works fully; Barcode/QR is a manual-verification prototype needing a real gateway." |
| "It's secure." | "Layered controls: JWT, RBAC, hotel scoping, sanitize, Helmet, rate limit, CORS — with HttpOnly cookies as the next step." |

---

## 4. Self-Generated Viva Q&A (Challenges + Comebacks)

### A. Database / Normalisation traps

**Q1. "MongoDB doesn't have foreign keys or joins. Isn't MySQL better for a hotel system?"**
> *"It's a real trade-off. MongoDB doesn't enforce foreign keys in the database, so I enforce referential integrity in the **application layer**: Mongoose `ObjectId` + `ref`, deletion guards (can't delete a hotel with dependent records), unique compound indexes like `(hotel, email)`, and per-record `403` hotel checks. For heavy relational reporting MySQL would be better, but my project is CRUD + a frozen invoice snapshot + multi-tenancy, and MongoDB's document model made those easier while I was learning MERN."*

**Q2. "You said data is duplicated for speed — so your database isn't normalised, right?"**
> *"Only `Invoice` is deliberately denormalised. My operational collections — `Hotel`, `User`, `Room`, `Guest`, `Booking`, `Payment` — follow 3NF using references, like MySQL tables with foreign keys. `Invoice` copies a **write-once snapshot** of guest name, room, price, and total so old bills never change and printing is a single `findOne()` with no `populate()`. In MySQL you'd solve the same billing-accuracy problem with a snapshot table — the reason is identical."*

**Q3. "What if a guest changes their phone — how many documents do you update?"**
> *"**One** — the `Guest` document, because `Booking` stores `guest: ObjectId` as a reference, not a copy of the phone. That's the update anomaly 3NF avoids."*

**Q4. "Why is 2NF automatic in your collections?"**
> *"Every collection uses a single `_id` primary key, so there is no composite key and no partial dependency. `(hotel, roomNumber)` and `(hotel, email)` are unique indexes for business rules, not primary keys."*

---

### B. Concurrency / Booking / Payment traps ← highest-risk area

**Q5. "Two receptionists book the same room at the same second. What happens?"**
> *"Booking creation runs inside a **MongoDB transaction** (`Booking.startSession()` → `session.withTransaction()`). Inside the transaction, `isRoomAvailable()` checks overlapping `Booked/CheckedIn` bookings using the `(room, status, checkIn, checkOut)` index. If both requests race, only one commits; the other gets **`409 Conflict`** and no room status is changed."*

**Q6. "Two staff click 'Collect Cash' on the same invoice at the same time. Can money be collected twice?"**
> *"No. Cash collection uses an **atomic conditional update** `{ _id: invoiceId, paymentStatus: { $ne: 'Paid' } }` — MongoDB only lets one update match, so the second one fails and rolls back. On top of that, `Payment.invoice` has a **unique index** (one payment per invoice) and the controller checks `invoice.paymentStatus === 'Paid'` up front."*

**Q7. "What if two invoices are generated at the same time — can they get the same number?"**
> *"No. `nextInvoiceNumber()` uses an atomic `$inc` on `InvoiceCounter` (keyed by hotel + year), plus a unique index `(hotel, invoiceNumber)` on `Invoice` as the final guarantee."*

**Q8. "Why can't you cancel a booking that already has a paid invoice?"**
> *"Because money was already collected — cancelling it would create an invoice/payment with no valid booking, breaking the audit trail. The controller blocks it with an explicit guard; that's a business rule from FR4/FR11."*

**Q9. "Your Barcode payment isn't verified automatically — is that a fake feature?"**
> *"It's an honest **academic prototype**: Cash works fully, while Barcode/QR creates a `Pending` payment with a `transactionId` and staff verifies it manually. For real deployment I would replace it with a gateway like Khalti/eSewa/Stripe and verify payments through a **webhook** so confirmation is automatic."*

---

### C. Security traps

**Q10. "Is your app safe from SQL injection?"**
> *"We use MongoDB, so classic SQL injection doesn't apply; the equivalent risk is **NoSQL operator injection** (`{"$ne": null}`). I block it with `express-mongo-sanitize` (strips `$`/`.` keys), Mongoose typed schemas, `ObjectId.isValid()`, and JWT `protect`. In MySQL I would use **parameterized queries / prepared statements**."*

**Q11. "Your JWT is in `localStorage` — isn't that an XSS vulnerability?"**
> *"Yes, that's the main remaining weakness: if an XSS bug appeared, script could read the token. I reduce XSS risk with React's auto-escaping (no `dangerouslySetInnerHTML`) and Helmet headers, but for production I'd move JWT to an **`HttpOnly` + `Secure` + `SameSite` cookie**, which JS cannot read — and then add CSRF protection."*

**Q12. "Can a Receptionist delete another hotel's room by changing the ID in the URL?"**
> *"No. `resolveHotelId` locks them to `req.user.hotel`, and the controller compares `room.hotel` against it before any write → **`403 Access denied`**. Even a valid ObjectId from another hotel fails."*

**Q13. "Why do you validate on the server if you already validate in the form?"**
> *"Client validation is only UX — anyone can bypass it with `curl` or Postman. The server is the **authoritative boundary** for data integrity, authorization, and concurrency; Mongoose `min`/`match`/`enum`, controller checks, and unique indexes still reject `pricePerNight: -5` or a foreign `hotelId`."*

**Q14. "Why is CORS open to any `*.vercel.app` origin — isn't that unsafe?"**
> *"That regex supports Vercel preview deployments, and it's safe under this auth model because authentication uses a **Bearer token in the `Authorization` header**, not cookies — a malicious site cannot silently attach my token. In production I would replace the wildcard with an exact preview/production allowlist."*

---

### D. Design & process traps

**Q15. "Why did you use 9 classes in the Class Diagram when you have 8 collections?"**
> *"The 9 classes are the conceptual OOP view: the 4 roles (`Admin`, `Manager`, `Receptionist`, `Accountant`) plus `Guest`, `Room`, `Booking`, `Invoice`, `Payment`. In the database, roles are stored as one `User` collection with a `role` enum — so inheritance among the 4 staff classes is **conceptual**, not four separate collections. That's why the Class Diagram and ER Diagram have different counts, and both are intentional."*

**Q16. "Why is Guest not an actor in the Use Case Diagram?"**
> *"Guests don't log in and have no role or password. They are **data records** in the `Guest` collection managed by staff, so they appear in the ER and Class diagrams, not as actors."*

**Q17. "Did you interview a real hotel owner?"**
> *"No formal client interviews — this was an academic project. I gathered requirements by studying my older single-admin version and comparing it with real hotel workflow, then documented the gaps and fixes in `docs/requirements.md` (Revision Notes) and verified them by testing on localhost and the live Render/Vercel deployment."*

**Q18. "Where are your tests? How do you know it works?"**
> *"I don't have an automated test suite or CI yet — that's an honest gap. I verified manually after each change: JWT login via the live Render API, `403` hotel scoping, CORS preflight from the Vercel origin, and booking/payment flows in the browser. Adding integration tests for transactions and role guards is my next improvement."*

**Q19. "Why MongoDB instead of MySQL if you know MySQL?"**
> *"I was learning MERN, and MongoDB's JSON-like documents fit JavaScript/React; my project also grew from one admin/one hotel to 4 roles/many hotels and Cash/Barcode payments, so adding `hotel`, `role`, and snapshot fields was easy. The trade-off is no DB-enforced foreign keys, which I handle in application code with refs, indexes, transactions, and deletion guards."*

---

### E. AI-usage trap ← explicitly on the checklist

**Q20. "Did AI write your project? Explain your development process."**
> *"I used **OpenCode**, an agentic coding tool, as an assistant — not copy-paste generation. I gave it strict project rules in `AGENTS.md`: no new features unless asked, hotel scoping on every operational record, fixed API response shapes, ESM imports, no new dependencies, and a plan shown before any change to auth, bookings, or payments. Work was split into small reviewed commits — CORS hardening (`0567063`), README/deployment docs (`f2ff82d`), Hotel Summit seed accounts (`a29722c`) — and I checked each change myself, including testing login and scoping against the live API. I can explain every design decision from the code and git history."*

---

## 5. Rapid-fire self-test — with model answers

1. **"Two users book the same room at once — prove your system handles it."**
   > *"`Booking.startSession()` + `withTransaction()`; inside it `isRoomAvailable()` uses the `(room, status, checkIn, checkOut)` index with the session. One commits; the second aborts with `409`, and room status only changes on commit."*
2. **"Why is your JWT in `localStorage` — isn't that insecure?"**
   > *"It's the main known trade-off: XSS could read it. I mitigate XSS via React auto-escaping and Helmet, and Bearer headers mean no CSRF risk. In production I'd use `HttpOnly` + `Secure` + `SameSite` cookies plus CSRF protection."*
3. **"You have 9 classes but 8 collections — which is wrong?"**
   > *"Neither. Class Diagram = conceptual OOP view (4 role classes + 5 domain classes); database = 1 `User` collection with a `role` enum. Role inheritance is conceptual, not four collections."*
4. **"How did you use AI, exactly?"**
   > *"I directed OpenCode with strict `AGENTS.md` rules, reviewed small commits (auth/CORS, docs, seed accounts), and tested login, hotel scoping, and CORS on the live API myself. The agent accelerated implementation; the design decisions and verification were mine."*
5. **"What is your biggest honest weakness, and what would you do next?"**
   > *"Barcode/QR payment is a manual-verification prototype — I'd integrate a real gateway with webhook confirmation. Also, no automated test suite yet, and JWT should move to HttpOnly cookies."*

---

**Golden viva rule:** short answer → one real example from your code → be honest about limits → say what you would improve next.
