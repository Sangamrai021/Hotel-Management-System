# Viva Prep — Part 6: Validation (Client-Side vs Server-Side)

> Same format as Parts 1–5: **Simple version** first (easy to say out loud), then **Technical version** (use these words when the professor pushes deeper). Ends with **self-generated viva Q&A** (questions + model answers). Exact rules come from `client/src/utils/formValidation.js` and `server/models/*.js` + `server/controllers/*.js`.

---

## 1. "What is validation?"

**Simple version**
> "Validation means checking the data **before accepting it** — so wrong or harmful data does not enter the database. For example, checking that a phone has 10 digits starting with 97 or 98, an email looks real, and a check-out date is after check-in."

**Technical version**
> "Validation is **input verification at multiple layers** — client-side (UI feedback), server-side (controller + Mongoose schema checks), and database-level constraints (unique indexes, transactions). It protects **data integrity**, prevents malformed requests from reaching the database, and reduces invalid writes and security risks."

### The 3 layers (say this first)

```
Browser (client)  →  fast feedback, UX only  ─┐
Express API       →  authoritative rules      ├─ same rules repeated on purpose
MongoDB           →  final guarantee          ─┘
```

> **One-liner:** *"Form = helpful, Server = mandatory, Database = final guarantee."*

---

## 2. Client-side validation — what you added

**Simple version**
> "In the browser, I check forms as the user types and on submit. If something is wrong, the field turns red and shows an inline error message — so the user fixes it immediately without waiting for the server."

**Technical version**
> "Centralised helpers in **`client/src/utils/formValidation.js`** return an `errors` object keyed by field name; pages apply `input-error` CSS and `<FieldError />`, disable submit while the request is in flight, and show server error banners. HTML `required` attributes and `min` on date inputs give a first pass."

### Exact client rules (from `formValidation.js`)

| Form / helper | Rules |
|---|---|
| **Room** (`validateRoomForm`) | `roomNumber` required + must contain at least one digit (`/^(?=.*[0-9])[a-zA-Z0-9-]+$/`); `roomType ∈ {Standard, Deluxe, Suite}`; `pricePerNight` finite number `≥ 1`; `hotelId` required for Admin forms |
| **Guest** (`validateGuestForm`) | `name` letters & spaces only (`/^[a-zA-Z\s]+$/`); `email` format (`/^[^\s@]+@[^\s@]{4,}\.[^\s@]{2,}$/`); `phone` exactly 10 digits starting **97 or 98** (`/^(97|98)[0-9]{8}$/`); `idProof ∈ {Citizenship, Passport, License}`; `idNumber` digits only (`/^[0-9]+$/`) |
| **Booking** (`validateBookingForm`) | `guest`, `room`, `checkIn`, `checkOut` required; `checkIn` not in the past; `checkOut > checkIn` and not today/past; uses `getLocalDateString()` for local-date comparison |
| **Hotel** (`validateHotelForm`) | `name`, `address`, `city` required; `phone` exactly 10 digits (`/^[0-9]{10}$/`); `email` format |
| **User / Staff** (`validateUserForm`) | `name` letters & spaces; `email` format; `password ≥ 8` chars on create (`PASSWORD_MIN_LENGTH`); `role ∈ {SuperAdmin, Manager, Receptionist, Accountant}`; `hotel` required for non-SuperAdmin roles |
| **Profile / Password** | Current password required to change password, new password ≥ 8 chars, strength meter in UI |

---

## 3. Server-side validation — what you added

**Simple version**
> "The server checks everything again — even if the browser was skipped. It checks field formats, business rules (like 'is this room free?' and 'is this email already used?'), permissions, and uses unique indexes and transactions so bad data cannot be saved."

**Technical version**
> "Three server layers: **(1) Mongoose schemas** (`required`, `trim`, `lowercase`, `enum`, `min`, regex `match`, `unique` / compound unique indexes); **(2) Controllers** — authorization, hotel scoping, date logic, duplicate/conflict and deletion guards; **(3) MongoDB** — unique indexes and multi-document transactions. `errorHandler` maps `ValidationError`, `CastError`, and duplicate key `11000` to clean JSON `{ message }` responses."

**Server highlights by layer**

| Layer | Examples |
|---|---|
| **Mongoose schemas** (`server/models/*.js`) | `Guest` phone `match: /^(97|98)[0-9]{8}$/`, name `match`, email `lowercase` + `match`; `Room` `roomNumber` regex `match`, `pricePerNight min: 1`, `roomType` / `status` `enum`; `User` `role` enum, `email unique`, bcrypt password; `Hotel` phone 10-digit `match`, `email unique`; `Booking` `status` enum, `pricePerNight min: 1`; `Payment` `method enum: ["Cash","Barcode"]`, `status` enum |
| **Controllers** (`server/controllers/*.js`) | `parseBookingDates()` re-checks check-in/check-out; `roomController` / `guestController` check per-hotel uniqueness; `isRoomAvailable()` inside a MongoDB transaction; `paymentController` checks `invoice.paymentStatus === "Paid"`, requires `transactionId` for Barcode; deletion guards (`Booking.exists()`, `Invoice.exists()`); `protect` + `allowRoles` + `resolveHotelId` + per-record `403` |
| **MongoDB / storage** | Unique indexes `User.email`, `Hotel.email`, `(hotel, email)` on Guest, `(hotel, roomNumber)` on Room, `(hotel, invoiceNumber)` and `booking` on Invoice, `invoice` on Payment; transaction + `(room, status, checkIn, checkOut)` index; atomic `$inc` invoice counter; atomic `paymentStatus: { $ne: "Paid" }` claim |
| **Error handling** (`server/middleware/errorHandler.js`) | `ValidationError` → `400`, `CastError` → `400`, `11000` duplicate key → `400`, `TokenExpiredError` / `JsonWebTokenError` → `401`; never leaks stack traces |

---

## 4. Client ↔ Server ↔ Database side-by-side

| Rule | Client (`formValidation.js`) | Server (schema + controller) | Database |
|---|---|---|---|
| Room number has a digit | Regex check | Schema `match` + `roomController` regex; unique per hotel | Unique index `(hotel, roomNumber)` |
| Guest phone 97/98 + 10 digits | `GUEST_PHONE_REGEX` | Schema `match: /^(97|98)[0-9]{8}$/` | — |
| Email format & uniqueness | `EMAIL_REGEX` | Schema `match`, `lowercase`, `unique` (`User`, `Hotel`) | Unique index `email`; `(hotel, email)` on Guest |
| Price ≥ 1 | `Number(form.pricePerNight) < 1` | Schema `min: [1, ...]` | — |
| Enum roles / types / status | Dropdown + list check | Schema `enum` (Room, Guest, Booking, Invoice, Payment, User) | — |
| Booking dates | `checkIn ≥ today`, `checkOut > checkIn` | `parseBookingDates()` re-checks both | — |
| No double booking | Availability preview | `isRoomAvailable()` inside **MongoDB transaction** | Compound index `(room, status, checkIn, checkOut)` |
| Payment method / txn ID | Form checks | `method ∈ {Cash, Barcode}`; Barcode requires `transactionId` (≤ 100 chars); invoice not already `Paid` | Unique `Payment.invoice`; atomic `paymentStatus: { $ne: "Paid" }` |
| No foreign data access | Role-based menus | `protect` + `allowRoles` + `resolveHotelId` + per-record `403` checks | — |
| Safe IDs | — | `mongoose.Types.ObjectId.isValid()` before queries; `express-mongo-sanitize` strips `$`/`.` operators | `CastError` → `400` |

---

## 5. "Why is server-side validation needed if you already validate on the client?" ← key viva question

**Simple version**
> "Because **anyone can skip the browser**. Client-side validation is only for user convenience — it makes forms friendly and fast. A person can use `curl` or Postman, or edit the JavaScript in the browser, and send bad data straight to the API. The server is the **last line of defense**, so it must never trust the client."

**Technical version**
> "Client-side validation is **not a security boundary** — it runs in an untrusted environment (the browser). Attackers can bypass it with direct HTTP requests (`curl`, Postman), disable JavaScript, or tamper with requests; even an honest client can send stale data if another user changed the record meanwhile. Server-side validation is the **authoritative enforcement point** for data integrity, authorization, and concurrency: it protects against malformed input, NoSQL operator injection (`express-mongo-sanitize` + `CastError` handling), duplicate creation (unique indexes), double booking (transactions), and double payment (atomic claims)."

### Concrete demo you can say / show in viva

```bash
curl -X POST http://localhost:9000/api/rooms \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"roomNumber":"ABC","roomType":"Deluxe","pricePerNight":-5}'
```
> *"My browser form would block this — `roomNumber` needs a digit and price must be ≥ 1. But the API receives it directly. The Mongoose schema rejects it: `roomNumber` fails its `match` regex (`400`), `pricePerNight` fails `min: 1` (`400`), and `errorHandler` returns a clean JSON message. Same for a Manager passing another hotel's `hotelId` → `403`, or a payload with `$gt` operators → stripped by `express-mongo-sanitize`."*

**One-liner comparison:**
- **Client-side** = *fast feedback, good UX, less server load*.
- **Server-side** = *real safety, data integrity, authorization — cannot be bypassed*.

---

## 6. Link to security (preview of Part 7)

Validation also helps security: regex/`enum`/`ObjectId.isValid()` restrict what values reach queries; **`express-mongo-sanitize`** strips `$` and `.` keys to stop **NoSQL injection**; **React auto-escapes** rendered text to stop **XSS**; **Helmet** adds safe HTTP headers.

---

## 7. Self-Generated Viva Q&A (Questions + Model Answers)

### Q1. What is validation, and why do you have it on both client and server?
> *"Validation checks input before storing it. Client-side gives fast, friendly feedback; server-side is the real enforcement because the browser can be bypassed."*

### Q2. Give 2 client-side rules from your project and where they live.
> *"In `client/src/utils/formValidation.js`: (1) `validateGuestForm` requires a 10-digit phone starting 97 or 98; (2) `validateBookingForm` rejects past check-in and check-out on or before check-in. Pages show inline `FieldError` messages and red `input-error` styling."*

### Q3. Give 2 server-side rules and where they live.
> *"In `server/models/Room.js`: `pricePerNight min: 1` and `roomNumber` regex `match`. In `server/controllers/bookingController.js`: `parseBookingDates()` re-checks dates and `isRoomAvailable()` runs inside a transaction."*

### Q4. Why can't client-side validation replace server-side validation? Give a concrete bypass.
> *"The browser is untrusted — anyone can send a request with `curl` or Postman, disable JS, or send stale data. Example: `POST /api/rooms` with `{"roomNumber":"ABC","pricePerNight":-5}` bypasses the form, but Mongoose `match` and `min: 1` reject it with `400`."*

### Q5. Which validation rules are enforced by the database itself, not form code?
> *"Unique indexes (`User.email`, `Hotel.email`, `(hotel, email)`, `(hotel, roomNumber)`, `(hotel, invoiceNumber)`, `Invoice.booking`, `Payment.invoice`), the transaction + `(room, status, checkIn, checkOut)` compound index for double booking, atomic `$inc` on `InvoiceCounter`, and the atomic `paymentStatus: { $ne: 'Paid' }` claim."*

### Q6. Where does Mongoose validation fit — client or server?
> *"Server-side model layer. It runs when a document is saved with `runValidators: true`, before MongoDB writes, and `errorHandler` converts `ValidationError` to a clean `400` JSON message."*

### Q7. How do you handle invalid ObjectIds in URLs or request bodies?
> *"Controllers call `mongoose.Types.ObjectId.isValid()` on IDs and `hotelId` before querying; otherwise Mongoose throws `CastError`, which `errorHandler` maps to `400 Invalid <path>: <value>` — never a `500` crash."*

### Q8. What stops duplicate emails or room numbers when two users submit at the same time?
> *"Unique indexes at the database level — even simultaneous requests cannot both insert the same `(hotel, email)` or `(hotel, roomNumber)`. The duplicate key error `11000` is mapped to `400 Duplicate value for ...`."*

### Q9. How do you validate booking dates on the server?
> *"`parseBookingDates()` rejects past check-in and requires check-out after check-in, matching (and not trusting) the client's `validateBookingForm`."*

### Q10. What validation exists for payments?
> *"Method must be `Cash` or `Barcode` (schema enum); Barcode requires a `transactionId`; the controller checks `invoice.paymentStatus !== 'Paid'` and uses an atomic conditional update; `Payment.invoice` is unique so one invoice cannot be paid twice."*

### Q11. Does client-side validation improve performance at all?
> *"Yes — it avoids obviously invalid round-trips to the API, reducing server load and latency for normal users. But it is a UX/efficiency layer, not a security control."*

### Q12. What happens when the API returns a `400` validation error to React?
> *"Axios rejects with the error response, the form displays the server message in an error banner (and field errors where mapped), and submit is re-enabled — so the user sees a clear message instead of a crash."*

---

## Self-test — model answers

1. **2 client-side + 2 server-side rules with file/layer:** *"Client (`formValidation.js`): guest phone 97/98 + 10 digits; booking dates not past / check-out > check-in. Server: `server/models/Room.js` `min: 1` + `roomNumber` regex; `server/controllers/bookingController.js` `parseBookingDates()`."*
2. **Why can't client replace server + bypass example:** *"Browser is untrusted; `curl -X POST /api/rooms -d '{"roomNumber":"ABC","pricePerNight":-5}'` skips the form but Mongoose `match`/`min` return `400`."*
3. **Rules enforced by DB itself:** *"Unique indexes (`email`, `(hotel, email)`, `(hotel, roomNumber)`, `(hotel, invoiceNumber)`, `Invoice.booking`, `Payment.invoice`), transaction + `(room, status, checkIn, checkOut)` index, `$inc` counter, atomic `paymentStatus: { $ne: 'Paid' }` claim."*

---

**Memory hook:** *"Form = helpful, Server = mandatory, Database = final guarantee."*
