# System Requirements — Hotel Management System (HMS)

This document defines the **Functional Requirements (FR)** and **Non-Functional Requirements (NFR)** of the current multi-tenant HMS. It supersedes the earlier single-admin version by adding four staff roles, hotel-scoped data isolation, hotel and staff account management, cash/barcode payment collection, and a security/middleware layer.

---

## 1. Functional Requirements

The functional requirements define the core features and operations that the system must perform.

### FR1 — User Authentication
The system shall provide secure JWT token-based authentication for all four staff roles (Admin, Manager, Receptionist, Accountant) with bcrypt-hashed password storage, `lastLogin` tracking, deactivated-account blocking, login rate limiting, role-based route guards, client-side logout (token clear), profile update, and change-password functionality.

### FR2 — Room Management
The system shall allow Admin and Manager to add, view, update, and delete rooms, and Receptionist to view rooms, within their assigned hotel, with search by room number, filter by type (`Standard`, `Deluxe`, `Suite`), filter by status (`Available`, `Occupied`), and pagination. Room numbers shall be unique per hotel, and a room with active bookings shall not be deletable.

### FR3 — Guest Management
The system shall allow Admin, Manager, and Receptionist to manage hotel guest records with validation for name, email, phone (10 digits starting 97/98), and numeric ID number, along with search (name/email/phone) and pagination. Guest email shall be unique per hotel, booking history shall be viewable, and a guest with existing bookings or invoices shall not be deletable.

### FR4 — Booking Management
The system shall allow Admin, Manager, and Receptionist to record guest bookings within their hotel, automatically prevent overlapping double-booking using MongoDB transactions and a compound index, reject past check-in dates, automatically update room status (`Available` / `Occupied`), and enforce valid status transitions `Booked → CheckedIn / Cancelled`, `CheckedIn → CheckedOut`. Cancelling a booking with a paid invoice or payment shall be blocked.

### FR5 — Billing and Invoice
The system shall automatically calculate stay duration (`days`) and `totalAmount`, and generate an immutable invoice snapshot for each booking with a unique per-hotel sequential invoice number (`INV-YYYY-00001`). Admin, Manager, and Receptionist may generate invoices; all four roles may view and search invoices (by guest name, room number, or invoice number). Only one invoice shall exist per booking, cancelled bookings cannot be invoiced, and the invoice shall be printable / saveable as PDF via the browser print dialog.

### FR6 — Dashboard
The system shall display real-time, hotel-scoped statistics: total rooms, occupied rooms, available rooms, total guests, bookings today, revenue this month, and pending payments (unpaid invoices). Admin may switch hotels via a hotel selector; other roles see only their assigned hotel.

### FR7 — Role-Based Access Control (RBAC)
The system shall enforce four roles (`SuperAdmin` / Admin, `Manager`, `Receptionist`, `Accountant`) using JWT claims and `allowRoles(...)` middleware on every API route, plus role-based navigation and protected UI routes with an Access Denied screen.

### FR8 — Multi-Tenant Hotel Scoping
The system shall scope every Room, Guest, Booking, Invoice, and Payment to a hotel. Non-Admin users shall be restricted to `req.user.hotel`; Admin may access all hotels by supplying `hotelId`, with a hotel selector in the UI. All list, detail, and stats queries shall respect this scope.

### FR9 — Hotel Management (Admin only)
The system shall allow Admin to create, view, update, and deactivate/delete hotels with required name, address, city, 10-digit phone, and unique email. Deleting a hotel with any dependent users, rooms, guests, bookings, invoices, or payments shall be blocked.

### FR10 — Staff/User Account Management (Admin only)
The system shall allow Admin to create, view, update, delete, and activate/deactivate staff accounts, assign a role (`Manager`, `Receptionist`, `Accountant`) and hotel, and reset/update passwords, with unique email validation.

### FR11 — Payment Collection & Verification
The system shall allow Admin, Manager, and Receptionist to collect payment against an invoice using `Cash` or `Barcode` (requiring a transaction ID), record `collectedBy`, prevent duplicate collection (one payment per invoice), support verification of pending Barcode payments, and provide payment listing, method breakdown, and revenue summary. All four roles may view payments.

### FR12 — Profile & Password Management
The system shall allow any logged-in staff member to view their profile (`getMe`), update their name and phone, and change their password after verifying the current password with a minimum length of 8 characters.

### FR13 — API Security & Error Handling
The system shall protect API traffic with Helmet security headers, MongoDB query sanitization, login rate limiting, configurable multi-origin CORS (including Vercel deployments), centralized error handling for validation/cast/duplicate-key/JWT errors, automatic client logout on `401`, and a `GET /health` endpoint.

### Role Capability Matrix

| Capability | Admin | Manager | Receptionist | Accountant |
|---|:---:|:---:|:---:|:---:|
| Login / Profile / Dashboard | ✔ | ✔ | ✔ | ✔ |
| Manage Hotels & Staff Users | ✔ | ✘ | ✘ | ✘ |
| Rooms CRUD | ✔ | ✔ | View only | ✘ |
| Guests & Bookings CRUD | ✔ | ✔ | ✔ | ✘ |
| Generate Invoice | ✔ | ✔ | ✔ | ✘ |
| View / Search Invoices | ✔ | ✔ | ✔ | ✔ |
| Collect / Verify Payment | ✔ | ✔ | ✔ | ✘ |
| View Payments & Summary | ✔ | ✔ | ✔ | ✔ |

---

## 2. Non-Functional Requirements

The non-functional requirements define the quality attributes and performance standards of the system.

### NFR1 — Performance
The system shall respond to API requests from all staff roles within 2 seconds for standard CRUD operations under normal load and load pages within 3 seconds. Server-side pagination (10 records per page), indexed MongoDB queries, selective field population, and TanStack Query caching/prefetching with cache invalidation shall be used to minimize database calls and keep response sizes bounded.

### NFR2 — Reliability and Availability
The system shall be deployed on cloud services (Render for the REST API, Vercel for the React client) backed by MongoDB Atlas, and provide a `GET /health` endpoint for availability monitoring. Data consistency shall be maintained with MongoDB transactions for bookings and atomic updates for invoice numbering and payment claims. The system shall handle expected error conditions gracefully; brief cold-start latency on free-tier hosting is acceptable.

### NFR3 — Security
The system shall implement JWT Bearer authentication (7-day expiry), bcrypt password hashing (10 rounds), login rate limiting (10 attempts per 15 minutes), Helmet security headers, MongoDB query sanitization, configurable multi-origin CORS, input validation on both frontend and backend, role-based authorization (`allowRoles`) and hotel scoping (`resolveHotelId`) on all protected routes, exclusion of password hashes from API responses, and automatic client logout on `401`.

### NFR4 — Usability
The system shall provide a simple, responsive, role-aware interface so that users of all four roles can operate it without technical training. It shall include role-based navigation (only permitted menus and actions), loading skeletons, inline form validation with error styling, confirmation modals for logout and destructive actions, search/filter/pagination controls, a password visibility toggle, demo login hints, and a print-friendly invoice layout.

### NFR5 — Maintainability
The system shall follow a layered MVC architecture with separate `models/`, `controllers/`, `routes/`, `middleware/`, `utils/`, and `config/` modules on the server, and `pages/`, `components/`, `context/`, `hooks/`, `api/`, and `config/` on the client. Centralized constants (`config/constants.js`), `asyncHandler`, a single `errorHandler`, ESM imports, and documented conventions (`AGENTS.md`) shall support easy updates and future enhancements.

### NFR6 — Data Integrity
The system shall enforce schema-level validation (required fields, enums, numeric minimums, regex formats), unique indexes (`User.email`, `Hotel.email`, `(hotel, email)` on Guest, `(hotel, invoiceNumber)` on Invoice, `Invoice.booking`, `Payment.invoice`), automatic derivation of `days`, `totalAmount`, and room status, and deletion guards that block removing records with dependent data. Invoice snapshots shall be immutable once generated to preserve billing accuracy.

### NFR7 — Scalability & Statelessness
The system shall use stateless JWT authentication with no server-side session storage, allowing the Express API to scale horizontally. It shall support multiple hotels and concurrent staff users, with hotel-scoped MongoDB indexes and bounded page sizes to keep performance predictable as data grows.

### NFR8 — Concurrency Control
The system shall prevent race-condition duplicates under concurrent requests: booking creation shall run inside a MongoDB transaction guarded by the compound index `(room, status, checkIn, checkOut)`; invoice numbering shall use an atomic `$inc` counter per hotel; and cash payment collection shall use an atomic conditional update (`paymentStatus: { $ne: "Paid" }`) with a unique index on `Payment.invoice`.

### NFR9 — Auditability & Traceability
The system shall maintain audit metadata on all primary collections (`createdAt`, `updatedAt`), record `lastLogin` on staff accounts, and record `collectedBy`, `paidAt`, and `transactionId` on invoices and payments. Combined with immutable invoice snapshots, this shall provide a complete traceable billing history.

### NFR10 — Deployability & Configuration Portability
The system shall be configurable entirely through environment variables (`MONGO_URI`, `JWT_SECRET`, `PORT`, `CORS_ORIGINS`, `VITE_API_URL`), with `.env.example` templates for both server and client, a Vercel SPA rewrite (`client/vercel.json`), and CORS support for configured origins and `*.vercel.app` previews, so the same codebase runs unchanged on localhost and in the cloud.

### NFR11 — Error Handling & Recoverability
The system shall translate validation errors, cast errors, duplicate-key errors (`11000`), and JWT errors into consistent JSON responses `{ message }` with appropriate HTTP status codes through a centralized `errorHandler`, forward async errors via `asyncHandler`, and present clear loading, empty, and error states on the client with automatic logout on `401`.

### NFR12 — Privacy & Tenant Isolation
The system shall ensure that non-Admin users cannot read or modify another hotel's rooms, guests, bookings, invoices, or payments even by supplying a foreign record ID (enforced by `resolveHotelId` and per-record hotel checks returning `403`), and shall never expose password hashes in API responses.

---

## 3. Revision Notes — Changes from the Older Single-Admin Version

| Old version | Current version (this document) |
|---|---|
| Single "admin" actor | Four roles: Admin (`SuperAdmin`), Manager, Receptionist, Accountant (FR1, FR7) |
| "Secure admin login and logout" | Authentication for all staff roles; client-side token logout; deactivation check, rate limiting, profile & password management (FR1, FR12) |
| "Protection of all routes" | Public routes: `/`, `/health`, `POST /api/auth/login`; all other routes protected by `protect` + `allowRoles` (FR13, NFR3) |
| "Admin" on room/guest/booking/invoice | Role-specific permissions + hotel scoping (FR2–FR6, FR8) |
| Dashboard with 6 KPIs | 7 KPIs — added `pendingPayments` (FR6) |
| "Download it as a PDF" | Print / Save as PDF via browser print dialog (`window.print()` + `@media print`) (FR5) |
| "Respond quickly / within a few seconds" | Measurable targets + React Query caching, pagination, indexes (NFR1) |
| "Operate reliably at all times" | Softened for free-tier cold starts; added `/health`, transactions, atomic updates (NFR2, NFR8) |
| "Structured MVC architecture" | Layered MVC plus `middleware/`, `utils/`, `config/` and client layer structure (NFR5) |
| — | Added FR8–FR13 (RBAC, multi-tenancy, hotels, users, payments, profile, API security) and NFR7–NFR12 (scalability, concurrency, auditability, deployability, error handling, tenant isolation) |
