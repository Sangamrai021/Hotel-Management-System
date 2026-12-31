# Viva Prep — Part 4: Normalisation up to 3NF (MySQL ↔ MongoDB)

> Same format as Parts 1–3: **Simple version** first (easy to say out loud), then **Technical version** (use these words when the professor pushes deeper). Ends with **self-generated viva Q&A** (questions + model answers). Formal collection fields live in `server/models/*.js`; the logical model is in `docs/viva-part3-design-diagrams.md` (ER + Schema).

---

## 0. The one idea to hold in your head

> **Normalisation is about *where a fact is stored* — not about which database you use.**
> - **MySQL** *pushes* you to 3NF: separate tables + foreign keys + `JOIN`.
> - **MongoDB** *lets you choose per collection*: **reference** (normalised, like MySQL) **or embed/duplicate** (denormalised, for faster reads).

**⚠️ Important correction before viva:** don't say *"my data is intentionally duplicated and nested in single documents for faster reads"* as a blanket statement. `Hotel`, `User`, `Room`, `Guest`, `Booking`, and `Payment` are all **linked by `ObjectId` references**, not nested. The accurate statement is:

> *"My **operational collections are normalised (3NF-style with references)**; only **`Invoice` intentionally duplicates a frozen snapshot** for fast single-document reads and immutable billing."*

**Memory hook:** *"Operational collections = 3NF with references (MySQL-style); `Invoice` = deliberate denormalised snapshot (MongoDB-style) for fast reads and immutable bills."*

---

## 1. "What is normalisation?"

**Simple version**
> "Normalisation means organising data so the **same fact is not stored again and again**. If you store a guest's phone number in 20 booking records, then changing it means editing 20 places — and missing one creates wrong data. Normalisation splits data into clean collections linked by IDs so each fact lives in one place."

**Technical version**
> "Normalisation is the systematic decomposition of relations using **functional dependencies** to remove **insertion, update, and deletion anomalies**. We progress through **1NF → 2NF → 3NF**. In a relational database these rules are structural; in MongoDB I use them as a **logical design guideline** while storing links as `ObjectId` references instead of JOINs."

### The 3 anomalies (with your own data)

| Anomaly | What it means | Example if guest data lived inside `Booking` |
|---|---|---|
| **Insertion** | Cannot store a fact without another fact | Can't add a new guest until they make a booking |
| **Update** | One change needs many edits | Guest changes phone → must edit all their booking documents |
| **Deletion** | Deleting one thing loses another | Deleting a guest's last booking deletes the guest's details too |

---

## 2. Side-by-side dictionary (MySQL → MongoDB)

| MySQL (you know this) | MongoDB (your project) |
|---|---|
| Table | **Collection** |
| Row | **Document** |
| Column | **Field** |
| `guest_id INT AUTO_INCREMENT PRIMARY KEY` | `_id: ObjectId(...)` auto-generated |
| `FOREIGN KEY (guest_id) REFERENCES guests(guest_id)` | `guest: ObjectId(...)`, `ref: "Guest"` — **no DB constraint; enforced in code** |
| `JOIN` on read | `.populate("guest")` or `$lookup` |
| `UNIQUE (hotel_id, email)` | `guestSchema.index({ hotel: 1, email: 1 }, { unique: true })` |
| `ON DELETE RESTRICT` | **Deletion guard in controller** (checks `Booking.exists()` etc.) |

---

## 3. 1NF, 2NF, 3NF — MySQL side by side with MongoDB

### 1NF — First Normal Form
- **Simple:** *"Each field holds one single value, and every record has a unique ID."*
- **Technical:** *"All attributes are **atomic** (no repeating groups or comma-separated multi-values), and every document/row has a unique primary key."*
- **MySQL:** columns like `guest_phone VARCHAR(10)` (one phone, not `"9800000000, 9840000000"`), `booking_id` PK.
- **MongoDB (your project):** `Guest.phone` is one string; `Booking` stores one `guest` and one `room` ObjectId per document; every collection has `_id`. MongoDB *allows* arrays, but our main operational collections avoid multi-valued fields → **1NF satisfied**.

### 2NF — Second Normal Form
- **Simple:** *"Be in 1NF, and every field depends on the **whole** ID — not just part of it."*
- **Technical:** *"1NF + **no partial dependency** of a non-key attribute on a proper subset of a composite primary key."*
- **MySQL:** only an issue with a composite PK, e.g. `(hotel_id, room_number)` where `room_type` depends on `room_number` alone. Fix: single surrogate `room_id` PK + `UNIQUE(hotel_id, room_number)`.
- **MongoDB (your project):** every collection uses a **single `_id` (ObjectId)** as PK → no partial key possible → **2NF automatic**. `(hotel, roomNumber)` and `(hotel, email)` are **unique indexes** for business rules, not primary keys.

### 3NF — Third Normal Form
- **Simple:** *"Be in 2NF, and fields depend **only on the ID**, not on another field."* ("The key, the whole key, and nothing but the key.")
- **Technical:** *"2NF + **no transitive dependency** (`key → A → B`); every non-key attribute is functionally dependent directly on the candidate key."*
- **MySQL:** `bookings` holds `guest_id`, `room_id`, `hotel_id` FKs only — no `guest_phone` or `room_type` columns copied in; those live in `guests` and `rooms`.
- **MongoDB (your project):** `Booking` keeps only `ObjectId` references (`hotel`, `guest`, `room`) plus booking-owned fields (`checkIn`, `checkOut`, `days`, `pricePerNight`, `totalAmount`, `status`). So `guestName` does not depend on `guest` inside `Booking` → **no transitive dependency → 3NF** for operational data.

---

## 4. "Show your own table normalisation" ← do this on the board in viva

**Step 0 — Unnormalised (0NF): one big `Booking_Report`**

```
Booking_Report { _id, hotelName, hotelCity, guestName, guestEmail, guestPhone,
                 roomNumber, roomType, roomPrice, checkIn, checkOut, totalAmount }
```
*Problem:* guest and room details repeat on every booking → **update anomaly** (guest changes phone → edit every booking), **insertion anomaly**, **deletion anomaly**. Same problem in MySQL and MongoDB.

**Step 1 → 1NF:** fields are atomic and every document has `_id`. (Still full of duplication.)

**Step 2 → 2NF:** single surrogate `_id` PK (no composite key → no partial dependency).

**Step 3 → 3NF:** split by functional dependency:

| Fields depend on | Moved to collection | MySQL equivalent table |
|---|---|---|
| `hotelName`, `hotelCity`, `phone`, `email` | **Hotel** | `hotels` |
| `name`, `email`, `phone`, `address`, `idProof`, `idNumber` | **Guest** | `guests` |
| `roomNumber`, `roomType`, `pricePerNight`, `status`, `description` | **Room** | `rooms` |
| `checkIn`, `checkOut`, `days`, `pricePerNight`, `totalAmount`, `status` + FK refs | **Booking** | `bookings` |

**Step 4 — Result (3NF operational model):**
```
Hotel   (_id, name, address, city, phone, email, isActive)
Guest   (_id, hotel*, name, email, phone, address, idProof, idNumber)
Room    (_id, hotel*, roomNumber, roomType, pricePerNight, status, description)
Booking (_id, hotel*, guest*, room*, checkIn, checkOut, days, pricePerNight, totalAmount, status)
                       * = ObjectId reference (MySQL: FOREIGN KEY)
```

**MySQL version — `bookings` table:**
```sql
CREATE TABLE bookings (
  booking_id INT AUTO_INCREMENT PRIMARY KEY,
  hotel_id   INT NOT NULL,
  guest_id   INT NOT NULL,
  room_id    INT NOT NULL,
  check_in   DATE NOT NULL,
  check_out  DATE NOT NULL,
  status     ENUM('Booked','CheckedIn','CheckedOut','Cancelled') DEFAULT 'Booked',
  FOREIGN KEY (guest_id) REFERENCES guests(guest_id),
  FOREIGN KEY (room_id)  REFERENCES rooms(room_id)
);
```
**MongoDB version — `Booking` document (same 3NF logic):**
```js
{
  _id: ObjectId("..."),
  hotel: ObjectId("..."),   // like hotel_id FK
  guest: ObjectId("..."),   // like guest_id FK
  room:  ObjectId("..."),   // like room_id FK
  checkIn: ISODate("..."), checkOut: ISODate("..."),
  days: 2, pricePerNight: 5000, totalAmount: 10000,
  status: "Booked"
}
```
👉 **Point to say:** *"My `Booking` collection is the same 3NF design as a MySQL `bookings` table with foreign keys — only the link is an `ObjectId` reference enforced by my code instead of a database constraint."*

---

## 5. The honest twist — why `Invoice` is deliberately NOT 3NF ← impresses the professor

**Simple version**
> "My `Invoice` collection copies guest name, room number, room type, dates, and total amount into the invoice itself. In strict 3NF that is repeated data, but I did it **on purpose**: an invoice must stay exactly the same forever. If a guest changes their name or the room price changes next year, the old bill must not change. So I freeze a **snapshot** once, and never update those fields again."

**Technical version**
> "`Invoice` contains intentional **denormalisation** of `guestName`, `roomNumber`, `roomType`, `checkIn`, `checkOut`, `days`, `pricePerNight`, and `totalAmount` — copied at generation from `Booking`, `Guest`, and `Room`. Formally this introduces transitive dependencies and breaks strict 3NF, but it fulfils **FR5 / NFR6 (immutable invoice snapshot)** and avoids four `populate()` calls on every print. The redundancy is safe because snapshot fields are **write-once** (never modified), `Invoice.booking` is **unique** (one invoice per booking), `Payment.invoice` is **unique**, and deletion of referenced records is blocked. `Booking.pricePerNight` is also a deliberate point-in-time copy of `Room.pricePerNight` for the same reason; `Payment.booking` is a denormalised FK for query convenience, not a duplicated attribute."

### MySQL ↔ MongoDB for the snapshot

**In MySQL**, to print a bill you'd normally `JOIN bookings → guests → rooms → hotels` (4 tables). But if room price changes next year, that `JOIN` shows the **new** price on an **old** bill — wrong! So even in MySQL you'd create an `invoices` table that **copies** guest name, room number, and price as a **historical snapshot** (a deliberate break of 3NF for accuracy/performance).

**In MongoDB**, you do the same thing more naturally — copy the snapshot fields into **one `Invoice` document**:

```js
{
  _id: ObjectId("..."),
  booking: ObjectId("..."),  // unique — 1 invoice per booking
  guestName: "Ram Thapa",    // frozen snapshot
  roomNumber: "101",         // frozen snapshot
  roomType: "Deluxe",        // frozen snapshot
  pricePerNight: 5000,       // frozen snapshot
  checkIn: ..., checkOut: ..., days: 2, totalAmount: 10000,
  paymentStatus: "Pending"
}
```

| | MySQL | MongoDB (your `Invoice`) |
|---|---|---|
| Read a bill | `JOIN` 3–4 tables (or read snapshot table) | **One `findOne()` — no JOIN / no `populate()`** |
| Old bill when price changes | Need snapshot columns to stay correct | Snapshot fields are **write-once** → automatically immutable |
| Is it 3NF? | Snapshot table intentionally breaks 3NF | Same intentional break — MongoDB's standard **"embed for read speed"** pattern |

**Exact words for the professor:**
> *"In MongoDB, embedding/duplicating data inside one document is a normal design choice for read speed. I applied it **only to `Invoice`**: a frozen copy of guest, room, dates, and amount lives in the invoice document so printing is a single read with no `populate()`, and old bills never change. In MySQL you would solve the same problem with a snapshot table and a JOIN-free report — the reason is identical, MongoDB just makes it simpler. I control the redundancy because those fields are written once and never updated, `Invoice.booking` and `Payment.invoice` are unique, and deletion of referenced records is blocked."*

> **Say this if challenged:** *"Operational collections follow 3NF; `Invoice` is a conscious, documented exception for historical billing accuracy. Normalisation is a tool, not a rule that overrides a business requirement."*

---

## 6. "MongoDB is NoSQL — does normalisation even apply?" ← likely challenge

**Simple + technical answer:**
> "Classical 3NF is defined for relational tables with foreign-key constraints and JOINs. MongoDB doesn't enforce foreign keys or JOINs at the database level, so I treat normalisation as a **logical design guideline**, not a database-enforced constraint. I applied 1NF–3NF to the operational data using `ObjectId` references and application-level guards, then deliberately denormalised `Invoice` for immutable snapshots. My **ER diagram** shows the 3NF logical model; my **Schema / Collection Structure** shows the physical MongoDB documents."

**Follow-up: "What if you had embedded everything?"**
> "Embedding guest and room data in every booking would be fast to read but would create update anomalies — changing one guest's phone would require updating many booking documents. Referencing keeps each fact in one document, which fits our multi-hotel, frequently-updated operational data."

### Why you still normalise in MongoDB (the defence)

| If you didn't normalise... | What goes wrong (same in MySQL & MongoDB) |
|---|---|
| Store `guestPhone` in every `Booking` | **Update anomaly:** guest changes phone → edit all their bookings |
| Store room details only inside `Booking` | **Insertion anomaly:** can't add a room before a booking exists |
| Delete a guest's only booking | **Deletion anomaly:** guest details vanish with the booking |

### How integrity is enforced differently

| Integrity rule | MySQL | MongoDB (your code) |
|---|---|---|
| No duplicate email | `UNIQUE(email)` | `unique: true` on `User.email`, `Hotel.email` |
| No duplicate guest per hotel | `UNIQUE(hotel_id, email)` | `index({ hotel: 1, email: 1 }, { unique: true })` |
| No orphan record | `FOREIGN KEY ... ON DELETE RESTRICT` | **Controller deletion guards** (`Booking.exists()`, `Invoice.exists()`) |
| No double booking | Locking / unique constraint | **Transaction + compound index** `(room, status, checkIn, checkOut)` |
| Sequential invoice numbers | `AUTO_INCREMENT` | Atomic `$inc` on `InvoiceCounter` |
| One payment per invoice | `UNIQUE(invoice_id)` | Unique index `Payment.invoice` |

---

## 7. One-paragraph answer to memorise

> *"Normalisation up to 3NF is a logical design principle, not a MySQL-only rule. For my operational collections — Hotel, User, Room, Guest, Booking, Payment — I followed 3NF just like MySQL: 1NF with atomic fields and `_id`, 2NF automatically with a single `_id` primary key, and 3NF by keeping guest, room, and hotel details in their own collections and linking them with `ObjectId` references instead of foreign keys. Because MongoDB has no database-level foreign keys, I enforce those links in the application with Mongoose `ref`, unique compound indexes, transactions, and deletion guards. Then I intentionally denormalised `Invoice` — MongoDB's embed-for-faster-reads pattern — copying a frozen snapshot of guest, room, and price into one document. This gives a single-document read with no `populate()` and guarantees immutable bills, and it is controlled because the snapshot is write-once. In MySQL you would make the same trade-off with a snapshot/report table; MongoDB just makes it natural."*

---

## 8. Self-Generated Viva Q&A (Questions + Model Answers)

### Q1. What is normalisation?
> *"Organising data so each fact is stored in one place, using functional dependencies to remove insertion, update, and deletion anomalies, normally up to 3NF."*

### Q2. Define 1NF, 2NF, and 3NF in one line each.
> *"**1NF:** atomic fields + unique `_id`. **2NF:** 1NF + no partial dependency on part of a composite key (automatic with our single `_id`). **3NF:** 2NF + no transitive dependency — fields depend only on the key, not on another non-key field."*

### Q3. What anomalies would occur if guest data were stored inside every Booking?
> *"**Insertion:** can't add a guest before their first booking. **Update:** guest changes phone → must edit every booking. **Deletion:** deleting a guest's last booking deletes the guest's details too."*

### Q4. Why is 2NF automatically satisfied in your collections?
> *"2NF only fails when there's a composite primary key and a field depends on part of it. Every collection uses a single `_id` PK, so no partial dependency is possible. `(hotel, roomNumber)` and `(hotel, email)` are unique indexes for business rules, not primary keys."*

### Q5. What transitive dependency did you remove when splitting `Booking_Report`?
> *"`Booking._id → guest → guestName, guestPhone`, and `Booking._id → room → roomType, roomPrice`. I moved guest fields to `Guest`, room fields to `Room`, and hotel fields to `Hotel`, keeping `Booking` with only `ObjectId` refs plus booking-owned fields."*

### Q6. In MySQL terms, what are `_id: ObjectId` and `guest: ObjectId(...), ref: "Guest"`?
> *"`_id` = `PRIMARY KEY` (like `booking_id INT AUTO_INCREMENT`). `guest: ObjectId, ref: 'Guest'` = `FOREIGN KEY (guest_id) REFERENCES guests(guest_id)` — except MySQL enforces it in the database while MongoDB relies on application-layer checks."*

### Q7. Which collection breaks 3NF on purpose, and why?
> *"`Invoice`. It copies `guestName`, `roomNumber`, `roomType`, `checkIn`, `checkOut`, `days`, `pricePerNight`, and `totalAmount` as a **write-once immutable snapshot** (FR5/NFR6), so old bills never change when guest or room data changes and printing is one `findOne()` with no `populate()`."*

### Q8. Give two reasons (one MongoDB, one business) that justify breaking 3NF in Invoice.
> *"**MongoDB reason:** embedding/duplicating a snapshot in one document is the standard embed-for-faster-reads pattern — single-document read, no JOIN/populate. **Business reason:** an invoice must stay frozen forever for billing accuracy."*

### Q9. If a guest changes their phone number, how many documents must be updated? Why?
> *"**One** — the `Guest` document. `Booking` stores `guest: ObjectId` (a reference, not a phone copy), and `Invoice` stores only `guestName` as a snapshot, not the phone. That's the 3NF benefit: no update anomaly."*

### Q10. What if the guest changes their **name** instead?
> *"I update `Guest.name` only; old `Invoice` documents keep their frozen `guestName` snapshot — that's intentional so historical bills still match what was billed."*

### Q11. Does normalisation even apply to MongoDB?
> *"Classical 3NF is defined for relational tables, but normalisation is a **logical design guideline** for MongoDB too. I applied 1NF–3NF for operational data using references and made one deliberate, documented exception for `Invoice`."*

### Q12. What if you had embedded everything in one big document?
> *"Faster reads, but update anomalies — changing one guest's phone would mean editing all their bookings. My operational data changes often and is hotel-scoped, so referencing is cleaner."*

### Q13. How do you guarantee integrity in MongoDB without foreign keys?
> *"Mongoose `ref` + `populate`, unique indexes (`(hotel, email)`, `(hotel, invoiceNumber)`, `Invoice.booking`, `Payment.invoice`), controller deletion guards, hotel-scope `403` checks, and MongoDB transactions/atomic updates for concurrency."*

### Q14. Would MySQL have worked for this project?
> *"Yes — especially with its enforced foreign keys and `ON DELETE RESTRICT`. The trade-off is more schema-migration work as the project evolved from one admin/one hotel to 4 roles/many hotels, and JOINs for invoice printing. For heavy relational reporting MySQL would be better; for this CRUD + snapshot + multi-tenant app, MongoDB's flexibility won."*

---

## Self-test — model answers

1. **One-line definition of 1NF, 2NF, 3NF:** *"1NF = atomic fields + unique `_id`; 2NF = 1NF + no partial dependency (automatic with single `_id`); 3NF = 2NF + no transitive dependency."*
2. **Transitive dependency removed from `Booking_Report`:** *"`Booking._id → guest → guestName/guestPhone` and `Booking._id → room → roomType/roomPrice`; removed by moving those fields into `Guest`, `Room`, and `Hotel` and keeping only `ObjectId` refs in `Booking`."*
3. **Collection that breaks 3NF on purpose + justification:** *"`Invoice` — immutable snapshot (FR5/NFR6) so old bills never change, plus single-document fast reads with no `populate()`; controlled because snapshot fields are write-once and `Invoice.booking`/`Payment.invoice` are unique."*
4. **Guest changes phone → how many documents updated?** *"Only 1 (`Guest`), because `Booking` references `guest` by `ObjectId` and `Invoice` does not copy the phone."*
5. **`_id` and `guest: ObjectId, ref: "Guest"` in MySQL terms:** *"`_id` = `PRIMARY KEY`; `guest` ref = `FOREIGN KEY`, but enforced in application code, not by the database."*
6. **Why is 2NF automatic?** *"Every collection has a single `_id` PK, so there is no composite key and no partial dependency; `(hotel, roomNumber)` etc. are unique indexes, not PKs."*
7. **Two reasons for Invoice denormalisation:** *"MongoDB: single-document embedded snapshot for fast reads with no JOIN/populate. Business: immutable historical bills when guest/room data changes later."*

---

**Golden viva rule:** short answer → point to your own collection/field → admit the trade-off → say how you control it.
