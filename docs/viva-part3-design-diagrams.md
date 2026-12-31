# Viva Prep — Part 3: Design Decisions & Diagrams

> Same format as Part 1 and Part 2: **Simple version** first (easy to say out loud), then **Technical version** (use these words when the professor pushes deeper). Ends with **self-generated viva Q&A** (questions + model answers). Formal requirements are in `docs/requirements.md`.

---

## 1. "What design decisions did you make, and why?"

**Simple version**
> "A design decision is a choice about **how** to build the system, not **what** it does. My main choices were: split the app into frontend and backend, give each role only its allowed actions, keep every hotel's data separate, use MongoDB transactions for bookings, freeze bill data into a snapshot, and host the API on Render and the website on Vercel."

**Technical version**

| Decision | Simple reason | Technical reason |
|---|---|---|
| **Layered MVC + middleware** | Code is split into clean folders, easy to fix | `models/` (data) → `controllers/` (logic) → `routes/` (URLs) → `middleware/` (`protect`, `allowRoles`, `asyncHandler`, `errorHandler`) → `utils/` (`resolveHotelId`, `nextInvoiceNumber`) |
| **RBAC with 4 roles** | Different staff get different buttons and API access | `allowRoles(...)` on backend routes + `RoleRoute` on frontend; least privilege |
| **Hotel scoping (multi-tenancy)** | One hotel cannot see another hotel's data | `resolveHotelId(req)` + per-record `hotel` checks → `403`; `SuperAdmin` may pass `hotelId` |
| **MongoDB references, not embedding everywhere** | Records stay separate and easy to query | `ObjectId` + Mongoose `ref`, `populate()` for reads; deletion guards enforce integrity |
| **Transactions for bookings** | Two people can't take the same room | `Booking.startSession()` → `withTransaction()` + compound index `(room, status, checkIn, checkOut)` |
| **Immutable invoice snapshot** | Old bills never change | Copy guest/room/price/dates into `Invoice` at generation; atomic `$inc` counter for `INV-YYYY-00001` |
| **Cash / Barcode prototype** | Simple payment handling for the project | Cash marks `Paid` atomically; Barcode creates `Pending` payment with manual verification (prototype) |
| **React Query + Axios interceptor** | Pages load fast and logout works everywhere | Caching, prefetching, invalidation; global `401` handler clears session |
| **Env-based config + split hosting** | Same code works locally and online | `VITE_API_URL`, `CORS_ORIGINS`; Vercel SPA rewrite, Render `/health` check |

---

## 2. "Why do we create diagrams at all?"

**Simple:** *"Diagrams are a picture of the system before and after coding. They help me plan, help others understand, and help explain the project in viva."*

**Technical:** *"UML diagrams give multiple views of the same architecture: **behaviour/actors** (Use Case), **time/order of calls** (Sequence), **logical data relationships** (ER), **object structure, methods and visibility** (Class), and **physical storage format** (Schema). They act as a blueprint during implementation and as maintenance documentation afterwards."*

---

## 3. Use Case Diagram

**Simple version**
> "It shows **who uses the system** and **what each one can do**. There are **4 actors** outside the system box — Admin, Manager, Receptionist, and Accountant — and **all use cases are inside one 'Hotel Management System' boundary**. There is **no database node**, because the database is internal to the system, not a user. Admin manages hotels and users plus all hotel operations; Manager handles rooms, bookings, invoices, and payments; Receptionist handles guests, bookings, invoices, and payments; Accountant only views invoices, payments, and the dashboard. I made it so the roles and permissions are clear at a glance."

**Technical version**
> "The Use Case Diagram models the **functional scope** and **actor–use-case associations** inside a single system boundary. Four actors represent the four `User.role` values and map to **FR1–FR13**. Admin (`SuperAdmin`) has global use cases (Manage Hotels, Manage Users/Staff) plus every hotel operation; Manager, Receptionist, and Accountant are scoped to their assigned hotel via `req.user.hotel`. It was created to validate role permissions before implementing route guards."

### Actor-by-actor use cases

| Actor | Use cases |
|---|---|
| **Admin** (`SuperAdmin`) | Login · View Dashboard · **Manage Hotels** · **Manage Users/Staff** · Manage Bookings · Add/Edit/Delete Rooms · Manage Guests · Manage Invoice · Collect Payment |
| **Manager** | Login · View Dashboard · Manage Bookings · Add/Edit/Delete Rooms · Manage Guests · Manage Invoice · Collect Payment |
| **Receptionist** | Login · View Dashboard · Manage Guests · Manage Bookings · Manage Invoice · Collect Payment · View Rooms |
| **Accountant** | Login · View Dashboard · View Invoices · View Payments *(read-only)* |

### Mermaid — Use Case Diagram (4 actors, single boundary, no database node)

```mermaid
flowchart LR
    Admin([Admin])
    Manager([Manager])
    Receptionist([Receptionist])
    Accountant([Accountant])

    subgraph HMS["Hotel Management System"]
        UC_Login(("Login"))
        UC_Dash(("View Dashboard"))
        UC_Hotel(("Manage Hotels"))
        UC_Users(("Manage Users / Staff"))
        UC_Rooms(("Add / Edit / Delete Rooms"))
        UC_ViewRooms(("View Rooms"))
        UC_Guests(("Manage Guests"))
        UC_Bookings(("Manage Bookings"))
        UC_Invoice(("Manage Invoice"))
        UC_ViewInvoice(("View Invoices"))
        UC_Payment(("Collect Payment"))
        UC_ViewPayment(("View Payments"))
    end

    Admin --- UC_Login & UC_Dash & UC_Hotel & UC_Users & UC_Rooms & UC_Guests & UC_Bookings & UC_Invoice & UC_Payment
    Manager --- UC_Login & UC_Dash & UC_Rooms & UC_Guests & UC_Bookings & UC_Invoice & UC_Payment
    Receptionist --- UC_Login & UC_Dash & UC_ViewRooms & UC_Guests & UC_Bookings & UC_Invoice & UC_Payment
    Accountant --- UC_Login & UC_Dash & UC_ViewInvoice & UC_ViewPayment
```

**Likely follow-up — "Why is there no Guest actor?"**
> "Guests do not log in and have no password or role. They are **data records** managed by staff (stored in the `Guest` collection), not users of the system — so they appear in the ER and Class diagrams, not as actors in the Use Case Diagram."

---

## 4. ER Diagram (Entity–Relationship)

**Simple version**
> "It shows what data we store and **how the data is linked**. I have **8 collections**: User, Hotel, Room, Guest, Booking, Invoice, Payment, and InvoiceCounter. Every collection has `_id` as its **Primary Key**. `User` is the **staff login accounts** (4 roles in one collection); `Guest` is the **hotel customer with no login**. Hotel has many Rooms, Guests, Bookings, Invoices, Payments, and Staff Users. Guest and Room go into Booking; Booking has one Invoice; Invoice has one Payment. I made it to show the structure and the 1:N links clearly."

**Technical version**
> "The ER diagram captures the **logical data model**: entities, attributes, keys (`_id` as PK on every collection; `ObjectId` reference fields as FKs), and **cardinalities** — `Hotel 1 : 0..* User / Room / Guest / Booking / Invoice / Payment`, `Hotel 1 : 0..1 InvoiceCounter`, `Guest 1 : 0..* Booking`, `Room 1 : 0..* Booking`, `Booking 1 : 0..1 Invoice` (`Invoice.booking` unique), `Invoice 1 : 0..1 Payment` (`Payment.invoice` unique), `User 1 : 0..* Payment` (`collectedBy`). Even though MongoDB does not enforce foreign keys at the database level, this diagram documents the referential rules I enforce in application code."

### Mermaid — ER Diagram

```mermaid
erDiagram
    HOTEL ||--o{ USER : employs
    HOTEL ||--o{ ROOM : contains
    HOTEL ||--o{ GUEST : registers
    HOTEL ||--o{ BOOKING : has
    HOTEL ||--o{ INVOICE : issues
    HOTEL ||--o{ PAYMENT : receives
    HOTEL ||--o| INVOICECOUNTER : tracks
    GUEST ||--o{ BOOKING : makes
    ROOM ||--o{ BOOKING : booked_in
    BOOKING ||--o| INVOICE : billed_by
    INVOICE ||--o| PAYMENT : settled_by
    USER ||--o{ PAYMENT : collects

    HOTEL {
        ObjectId _id PK
        String name
        String address
        String city
        String phone
        String email UK
    }
    USER {
        ObjectId _id PK
        String name
        String email UK
        String password
        String role
        ObjectId hotel FK
        Boolean isActive
        Date lastLogin
    }
    ROOM {
        ObjectId _id PK
        ObjectId hotel FK
        String roomNumber
        String roomType
        Number pricePerNight
        String status
    }
    GUEST {
        ObjectId _id PK
        ObjectId hotel FK
        String name
        String email
        String phone
        String idProof
        String idNumber
    }
    BOOKING {
        ObjectId _id PK
        ObjectId hotel FK
        ObjectId guest FK
        ObjectId room FK
        Date checkIn
        Date checkOut
        Number days
        Number totalAmount
        String status
    }
    INVOICE {
        ObjectId _id PK
        ObjectId hotel FK
        ObjectId booking FK "UK"
        String invoiceNumber UK
        String paymentStatus
        String guestName "snapshot"
    }
    PAYMENT {
        ObjectId _id PK
        ObjectId hotel FK
        ObjectId invoice FK "UK"
        ObjectId booking FK
        ObjectId collectedBy FK
        Number amount
        String method
        String status
    }
    INVOICECOUNTER {
        String _id PK
        Number seq
    }
```

**Likely follow-up — "Who is User? Is that the hotel guest?"**
> "No. `User` is a **staff login account** — Admin, Manager, Receptionist, or Accountant, separated by `role`. `Guest` is the hotel customer, with no login."

**Field-level data types and constraints:** see `server/models/*.js` (the authoritative Mongoose schemas).

---

## 5. Class Diagram

**Simple version**
> "It shows the **9 main classes**, their **fields and methods**, whether each is public or private, and how classes are connected. The classes are Admin, Manager, Receptionist, Accountant, Guest, Room, Booking, Invoice, and Payment. For example, `password` is private (`-`) and hidden from API replies, while `_id`, `name`, `email`, and `status` are public (`+`). Booking is connected to Invoice, and Invoice to Payment with a strong 'part-of' link; Guest and Room connect to Booking. I also show multiplicities like `1` and `0..*`."

**Technical version**
> "The Class Diagram gives an **object-oriented view**: class name, attributes with **access modifiers** (`+` public, `-` private for `_id`, bcrypt `password`, internal helpers), typed fields with `{PK}`, `{FK}`, `{UK}` markers, and operations taken from the controllers (e.g. `Booking.calculateTotals()` pre-save hook, `Booking.checkRoomAvailability()`, `Invoice.generateInvoice()`, `Payment.collectPayment()`). Relationships use **composition/aggregation** (`Booking ◆— Invoice 1 : 0..1`, `Invoice ◆— Payment 1 : 0..1` — the child cannot exist without the parent and deletion is blocked), **associations** (`Guest 1 : 0..* Booking`, `Room 1 : 0..* Booking`, `Admin/Manager/Receptionist → Payment` via `collectedBy`), and **multiplicities**. The four staff classes show **conceptual generalization/inheritance from `Admin`** as the full-privilege super-role; in code this is implemented with one `User` collection and a `role` enum + `allowRoles`, not four separate collections."

### Mermaid — Class Diagram (9 classes)

```mermaid
classDiagram
    class Admin {
        +ObjectId _id {PK}
        +String name
        +String email {UK}
        -String password
        +String role = "SuperAdmin"
        +ObjectId hotel = null
        +Boolean isActive
        +createHotel() Hotel
        +createStaffUser() User
        +ViewDashboard()
        +manageBookings()
        +collectPayment()
    }
    class Manager {
        +ObjectId _id {PK}
        +String name
        +String email {UK}
        -String password
        +String role = "Manager"
        +ObjectId hotel {FK}
        +addEditDeleteRoom() Room
        +manageBookings()
        +generateInvoice() Invoice
        +collectPayment()
    }
    class Receptionist {
        +ObjectId _id {PK}
        +String name
        +String email {UK}
        -String password
        +String role = "Receptionist"
        +ObjectId hotel {FK}
        +manageGuest() Guest
        +manageBookings()
        +generateInvoice() Invoice
        +collectPayment()
    }
    class Accountant {
        +ObjectId _id {PK}
        +String name
        +String email {UK}
        -String password
        +String role = "Accountant"
        +ObjectId hotel {FK}
        +viewInvoices() Invoice[]
        +viewPayments() Payment[]
        +ViewDashboard()
    }
    class Guest {
        +ObjectId _id {PK}
        +ObjectId hotel {FK}
        +String name
        +String email
        +String phone
        +String idProof
        +String idNumber
        +validateGuestForm() Boolean
        +getBookingHistory() Booking[]
    }
    class Room {
        +ObjectId _id {PK}
        +ObjectId hotel {FK}
        +String roomNumber
        +String roomType
        +Number pricePerNight
        +String status
        +isAvailable() Boolean
        +updateStatus() void
    }
    class Booking {
        +ObjectId _id {PK}
        +ObjectId hotel {FK}
        +ObjectId guest {FK}
        +ObjectId room {FK}
        +Date checkIn
        +Date checkOut
        +Number days
        +Number pricePerNight
        +Number totalAmount
        +String status
        +calculateTotals() void
        +checkRoomAvailability() Boolean
        +updateStatus() void
    }
    class Invoice {
        +ObjectId _id {PK}
        +ObjectId hotel {FK}
        +ObjectId booking {FK,UK}
        +String invoiceNumber {UK}
        +String guestName
        +String roomNumber
        +Number totalAmount
        +String paymentStatus
        +generateInvoice() Invoice
        +printInvoice() void
    }
    class Payment {
        +ObjectId _id {PK}
        +ObjectId hotel {FK}
        +ObjectId invoice {FK,UK}
        +ObjectId collectedBy {FK}
        +Number amount
        +String method
        +String status
        +String transactionId
        +collectPayment() Payment
        +verifyPayment() Payment
    }

    Admin <|-- Manager : conceptual role inheritance
    Admin <|-- Receptionist : conceptual role inheritance
    Admin <|-- Accountant : conceptual role inheritance

    Guest "1" --> "0..*" Booking : makes
    Room "1" --> "0..*" Booking : assigned to
    Booking "1" *-- "0..1" Invoice : freezes bill
    Invoice "1" *-- "0..1" Payment : settled by
    Admin "1" --> "0..*" Payment : collectedBy
    Manager "1" --> "0..*" Payment : collectedBy
    Receptionist "1" --> "0..*" Payment : collectedBy
```

**Honest note to say if asked:** *"The inheritance arrows are conceptual — all four roles live in one `User` collection separated by the `role` enum, and permissions are enforced with `allowRoles`. The diagram has exactly 9 classes; `Hotel` and `InvoiceCounter` are shown in the ER and Schema diagrams."*

---

## 6. Sequence Diagram

**Simple version**
> "It shows **step by step, in time order**, what happens when a user does one action — who sends a message to whom and what comes back. For example, when Receptionist creates a booking: the browser sends the request, the server checks the JWT token and role, then inside a database transaction it checks if the room is free for those dates, saves the booking, updates the room status, and sends back the result."

**Technical version**
> "A Sequence Diagram models the **chronological message passing between lifelines** (Client UI → Axios → Express middleware → Controller → MongoDB) for a single use case. It is created to show **control flow, validation order, and failure/rollback points** that static diagrams cannot show — especially important for concurrent booking safety and payment collection."

### Walkthrough — "Create Booking" (FR4 / NFR8)

1. Receptionist submits the booking form → `POST /api/bookings`.
2. `protect` verifies the **Bearer JWT**, loads `req.user` from `User` (`401` if missing/invalid/deactivated).
3. `allowRoles("SuperAdmin", "Manager", "Receptionist")` checks the role (`403` otherwise).
4. `BookingController.createBooking` parses dates (rejects past check-in, `checkOut > checkIn`) and validates `guest`/`room` ObjectIds.
5. Starts a **MongoDB transaction** (`Booking.startSession()` → `withTransaction()`); `isRoomAvailable()` checks overlapping `Booked/CheckedIn` bookings against the `(room, status, checkIn, checkOut)` index.
6. If free → `Booking.create()` (pre-save hook sets `days`, `totalAmount`) → syncs `Room.status` → **commit**. If conflict → **abort** with `409`.
7. Response returns to React → **TanStack Query invalidates** bookings/rooms/dashboard cache → UI refreshes.

### Mermaid — Sequence Diagram (Create Booking)

```mermaid
sequenceDiagram
    actor Rec as Receptionist (UI)
    participant Ax as Axios / React Query
    participant MW as Express protect + allowRoles
    participant BC as BookingController
    participant DB as MongoDB (Transaction)

    Rec->>Ax: Submit booking form
    Ax->>MW: POST /api/bookings (Bearer JWT)
    MW->>DB: jwt.verify + User.findById(-password)
    alt invalid / inactive
        DB-->>Ax: 401 Unauthorized
        Ax-->>Rec: Auto-logout + Login page
    else valid token & allowed role
        MW->>BC: req.user + req.body
        BC->>BC: parseBookingDates() + ObjectId.isValid()
        BC->>DB: startSession() / withTransaction()
        BC->>DB: isRoomAvailable(room, checkIn, checkOut)
        alt overlapping booking exists
            DB-->>BC: conflict
            BC->>DB: abortTransaction()
            BC-->>Ax: 409 Conflict
            Ax-->>Rec: Show "Room not available"
        else room free
            BC->>DB: Booking.create({ session }) (days, totalAmount)
            BC->>DB: Room.updateOne(status: "Occupied", { session })
            BC->>DB: commitTransaction()
            DB-->>BC: committed booking
            BC-->>Ax: 201 Created + booking
            Ax->>Ax: invalidateQueries(bookings, rooms, dashboard)
            Ax-->>Rec: Refreshed booking list
        end
    end
```

**Alternative easy flow — "Login" (FR1):** Client → rate limiter → `authController.loginUser` → `User.findOne({ email })` → `isActive` check → `bcrypt.compare` → update `lastLogin` → `jwt.sign` → return `{ token, user }` → client stores token in `localStorage`.

---

## 7. Schema Diagram (MongoDB Collection Structure)

**Simple version**
> "It shows the **exact fields inside each collection**, with data type and description — like `_id: ObjectId`, `email: String (unique)`, `status: String (enum)`. In the hardcopy report I use a `Field | Data Type | Description` table under the heading 'Database Design (Collections)', with a note explaining that in MongoDB these are **collections and documents**, not SQL tables and rows. It takes less space to print than a long table."

**Technical version**
> "The Schema Diagram is the **physical data model** for MongoDB: one document structure per Mongoose model, showing `_id` (ObjectId PK, or String for `InvoiceCounter`), field types, required/enum/regex/min constraints, `ref` targets, default values, timestamps, and **compound unique indexes** (`(hotel, email)`, `(hotel, roomNumber)`, `(hotel, invoiceNumber)`, `Invoice.booking`, `Payment.invoice`). It differs from the ER diagram: **ER = logical entities and relationships; Schema = physical document fields and validation**. Source of truth: `server/models/` (8 model files)."

### Compact 8-collection summary

| Collection | PK | Key fields | Unique / notable indexes |
|---|---|---|---|
| **Hotel** | `_id` ObjectId | `name`, `address`, `city`, `phone`, `email`, `isActive` | `email` unique |
| **User** | `_id` ObjectId | `name`, `email`, `password` (bcrypt), `role`, `hotel`, `phone`, `isActive`, `lastLogin` | `email` unique; 4 roles |
| **Room** | `_id` ObjectId | `hotel`, `roomNumber`, `roomType`, `pricePerNight`, `status`, `description` | `(hotel, roomNumber)` unique |
| **Guest** | `_id` ObjectId | `hotel`, `name`, `email`, `phone`, `address`, `idProof`, `idNumber` | `(hotel, email)` unique |
| **Booking** | `_id` ObjectId | `hotel`, `guest`, `room`, `checkIn`, `checkOut`, `days`, `pricePerNight`, `totalAmount`, `status` | `(room, status, checkIn, checkOut)` for availability |
| **Invoice** | `_id` ObjectId | `hotel`, `booking`, `guest`, `room`, `invoiceNumber`, `paymentStatus`, frozen snapshot fields | `booking` unique; `(hotel, invoiceNumber)` unique |
| **Payment** | `_id` ObjectId | `hotel`, `invoice`, `booking`, `amount`, `method`, `status`, `transactionId`, `collectedBy`, `paidAt` | `invoice` unique |
| **InvoiceCounter** | `_id` String (`hotel-year`) | `seq` (atomic `$inc`) | one counter per hotel per year |

---

## 8. Quick comparison table (memorise this)

| Diagram | Shows | Why it was created |
|---|---|---|
| **Use Case** | 4 actors + what each can do, inside one boundary | Verify roles and functional scope (FR1–FR13) |
| **Sequence** | Step-by-step message order over time | Show control flow, middleware order, transaction/rollback |
| **ER** | Entities, `_id` PKs, 1:N relationships | Show logical data structure and links |
| **Class** | 9 classes, attributes, methods, `+`/`-`, inheritance, composition, multiplicity | Show object structure, behaviour, visibility |
| **Schema** | Exact MongoDB document fields and indexes | Bridge ER → Mongoose code; print-friendly collection structure |

---

## 9. Self-Generated Viva Q&A (Questions + Model Answers)

### Q1. What diagrams did you make, and why?
> *"Five views: Use Case for actors and permissions, ER for logical entities and 1:N links, Class for attributes/methods/visibility and relationships, Sequence for step-by-step flow and rollback points, and Schema for exact MongoDB fields and indexes. Together they cover behaviour, time, logic, objects, and storage."*

### Q2. How many actors are in your Use Case Diagram? Name them.
> *"Four: Admin (`SuperAdmin`), Manager, Receptionist, and Accountant. All use cases sit inside one 'Hotel Management System' boundary, and there is no database node because the database is internal, not an actor."*

### Q3. Why is Guest not an actor?
> *"Guests don't log in and have no role or password. They are data records in the `Guest` collection managed by staff, so they appear in the ER and Class diagrams, not as actors."*

### Q4. Which use cases are Admin-only?
> *"Manage Hotels and Manage Users/Staff — creating, updating, deactivating, and deleting hotels and staff accounts. Regular hotel operations are also available to Admin across any hotel."*

### Q5. What is the difference between `User` and `Guest` in your ER diagram?
> *"`User` is a staff login account — Admin, Manager, Receptionist, or Accountant, distinguished by the `role` enum, with a bcrypt password and an assigned `hotel`. `Guest` is the hotel customer, has no login or password, and belongs to a hotel."*

### Q6. What is the primary key in each collection, and how are relationships represented?
> *"Every collection has `_id` (ObjectId) as its primary key — `InvoiceCounter` uses a String `_id`. Relationships use `ObjectId` reference fields with Mongoose `ref`, like a foreign key in MySQL, but enforced in application code with deletion guards and unique indexes rather than database-level foreign key constraints."*

### Q7. What is the cardinality between Booking and Invoice, and between Invoice and Payment?
> *"`Booking 1 : 0..1 Invoice`, made unique by `Invoice.booking`, and `Invoice 1 : 0..1 Payment`, made unique by `Payment.invoice`. So one booking gets at most one invoice, and one invoice gets at most one payment."*

### Q8. Why does your Class Diagram have 9 classes but your database has 8 collections?
> *"The 9 classes are the conceptual object view: 4 role classes plus `Guest`, `Room`, `Booking`, `Invoice`, `Payment`. In the database all 4 roles are stored in one `User` collection using a `role` enum, so the inheritance arrows among the roles are conceptual, not four separate collections. `Hotel` and `InvoiceCounter` appear in the ER and Schema diagrams."*

### Q9. What do `+` and `-` mean in your Class Diagram? Give an example.
> *"`+` is public and `-` is private. For example `+String email` and `+String role` are public, while `-String password` is private — the bcrypt hash is never returned in API responses (`.select('-password')`)."*

### Q10. What relationship types did you use in the Class Diagram?
> *"**Generalization/inheritance** (conceptual, from `Admin` super-role to the other 3 roles), **composition** (`Booking ◆— Invoice`, `Invoice ◆— Payment` — child cannot exist without its parent), and **associations** with multiplicity (`Guest 1 — 0..* Booking`, `Room 1 — 0..* Booking`, `User → Payment` via `collectedBy`)."*

### Q11. Walk me through 4 steps of your Create Booking sequence diagram.
> *"Receptionist submits `POST /api/bookings` → `protect` verifies JWT and loads `req.user`, `allowRoles` checks the role → inside a MongoDB transaction `isRoomAvailable()` checks overlapping bookings via the `(room, status, checkIn, checkOut)` index → if free, `Booking.create()` and `Room.status` update commit together, otherwise abort with `409`."*

### Q12. Where do validation and failure/rollback points appear in the sequence diagram?
> *"Date and ObjectId validation happen in the controller before the transaction; the main rollback point is the transaction `abortTransaction()` on a room conflict, which also prevents room status from being changed. Auth failures return `401`, role failures `403`, and conflicts `409`."*

### Q13. What is the difference between an ER diagram and a Schema diagram?
> *"ER is the **logical** view — entities, keys, and 1:N relationships. Schema is the **physical** MongoDB view — exact fields, types, defaults, enums, and unique indexes for each of the 8 collections. ER maps to the design; Schema maps directly to `server/models/*.js`."*

### Q14. Why did you make a Gantt chart too?
> *"To show the phase-wise schedule — requirements, design, backend, frontend, security, deployment, and documentation — and link each phase to its milestone (M1–M6). It shows the development process in order for the project report."*

### Q15. If you could improve your diagrams, what would you add?
> *"I would add a Sequence Diagram for payment collection (especially the atomic `paymentStatus: { $ne: 'Paid' }` claim) and keep the Mermaid sources under `docs/` so they stay in sync with the code as the system changes."*

---

## Self-test — model answers

1. **Name the 4 actors in your Use Case Diagram and one Admin-only use case.**
   > *"Admin, Manager, Receptionist, Accountant. Admin-only: Manage Hotels and Manage Users/Staff."*
2. **Why is Guest not an actor?**
   > *"Guests have no login or role; they are data records in the `Guest` collection managed by staff."*
3. **In your ER diagram, what is the cardinality between Booking and Invoice, and which field makes it unique?**
   > *"`Booking 1 : 0..1 Invoice`, enforced by the unique index `Invoice.booking`."*
4. **Walk through 3–4 steps of the Create Booking sequence — what stops double booking?**
   > *"`POST /api/bookings` → `protect` + `allowRoles` → MongoDB transaction with `isRoomAvailable()` using the `(room, status, checkIn, checkOut)` index → commit booking + room status together, or abort with `409` on conflict."*
5. **What is the difference between an ER diagram and a Schema diagram?**
   > *"ER shows logical entities, keys, and 1:N relationships; Schema shows the exact MongoDB document fields, types, constraints, and indexes."*

---

**Golden viva rule:** short answer → one real example from your code/diagram → be honest about limits → say what you would improve next.
