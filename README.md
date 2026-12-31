# HMS — Hotel Management System

A full-stack, multi-tenant **Hotel Management System** built with the MERN stack (MongoDB, Express, React, Node.js). It provides a hotel-scoped admin panel with role-based access control, room and guest management, atomic booking availability checks, sequential invoicing, cash/QR-barcode payment collection with manual verification, and user profiles.

Deployed on **Render** (Express API) and **Vercel** (React frontend), and also runnable entirely on **localhost**.

---

## Tech Stack

**Backend (`server/`)**
- Node.js (ESM) & Express 4
- MongoDB & Mongoose 8
- Authentication: `jsonwebtoken` (7-day JWT) & `bcryptjs`
- Security & Config: `helmet`, `cors`, `express-mongo-sanitize`, `express-rate-limit`, `dotenv`

**Frontend (`client/`)**
- React 19 & Vite 8
- React Router 7
- TanStack Query 5 & Axios
- Plain CSS (`index.css`, `App.css`)

---

## Roles & Multi-Tenancy

Every Room, Guest, Booking, Invoice, and Payment belongs to a hotel. Non-SuperAdmin users are locked to their assigned hotel (`req.user.hotel`); `SuperAdmin` has no assigned hotel (`null`), can manage all hotels, and can filter/scope pages using the navbar hotel selector (`hotelId`).

| Role | Hotel Scope | UI & API Access |
|---|---|---|
| `SuperAdmin` | All hotels (optional `hotelId` scope) | Hotels, Users, Rooms (incl. Add/Edit), Guests, Bookings, Invoices (view/generate), Payments (view/collect/verify), Dashboard, Profile |
| `Manager` | Own hotel | Rooms (incl. Add/Edit), Guests, Bookings, Invoices (view/generate), Payments (view/collect/verify), Dashboard, Profile |
| `Receptionist` | Own hotel | Rooms (view), Guests, Bookings, Invoices (view/generate), Payments (view/collect/verify), Dashboard, Profile |
| `Accountant` | Own hotel | Invoices (view only), Payments (view only), Dashboard, Profile |

> 📐 [Use Case Diagram](docs/use-case-diagram.md) — actors and their use cases within the system.
> 📄 [System Requirements](docs/requirements.md) — functional and non-functional requirements (FR1–FR13, NFR1–NFR12) and revision notes.
> 🗄️ [Database Design](docs/database-design.md) — MongoDB collection structures (Field, Data Type, Description) for all 8 collections.

---

## Features

### Authentication & Security
- Email/password login (`POST /api/auth/login`) with 7-day JWT stored in `localStorage`
- Login rate limiting (`10` attempts per `15` minutes), `helmet`, `express-mongo-sanitize`, and `50kb` JSON body limit
- `protect` + `allowRoles` backend middleware and `ProtectedRoute` / `RoleRoute` frontend guards
- Global `401` Axios interceptor clears local session data and redirects to `/login`
- Account activation/deactivation check on login and `lastLogin` timestamp tracking
- Environment-driven CORS allowlist with preflight support (see [CORS & Environment](#cors--environment))

### Hotels (`SuperAdmin` only)
- Create, list (search by name or city, paginated), view, edit, and delete hotels
- Shows staff count and room count per hotel
- Deletion is blocked while any users, rooms, guests, bookings, invoices, or payments still reference the hotel

### Users (`SuperAdmin` only)
- Create, list (search by name/email, filter by role, paginated), view, edit, delete, and activate/deactivate staff users
- Assign roles (`SuperAdmin`, `Manager`, `Receptionist`, `Accountant`) and hotel assignment (required for non-SuperAdmin roles)
- Guardrails: cannot delete or deactivate your own account or any `SuperAdmin`; cannot demote a `SuperAdmin`

### Rooms
- Add, edit, delete, search by room number, and filter by type (`Standard`, `Deluxe`, `Suite`) or status (`Available`, `Occupied`)
- Room numbers must contain at least one digit and be unique within a hotel
- Cannot delete an occupied room

### Guests
- Add, edit, delete, and search guests by name, email, or phone
- View per-guest booking history (`GET /api/guests/:id/bookings`)
- Cannot delete a guest with active (`Booked` or `CheckedIn`) bookings

### Bookings
- Create bookings with guest, room, check-in, and check-out dates (auto-calculates `days` and `totalAmount`)
- Double-booking prevention using a MongoDB transaction + room booking-version touch and compound index
- Availability check endpoint (`GET /api/bookings/check-availability`)
- Status transitions: `Booked → CheckedIn → CheckedOut`, `Booked → Cancelled`
- Syncs room status (`Occupied` on check-in; `Available` when checked out/cancelled if no other `CheckedIn` booking exists on that room)
- Cannot delete an active `CheckedIn` booking

### Invoices
- Generate an immutable invoice snapshot from a booking (blocked for `Cancelled` bookings; one invoice per booking)
- Sequential per-hotel invoice numbering (`INV-YYYY-00001`, 5-digit sequence) backed by `InvoiceCounter`
- Full printable invoice detail view (browser print / Save as PDF)

### Payments
- Collect payments for pending invoices via **`Cash`** or **`Barcode`** (QR prototype; restricted to `SuperAdmin`, `Manager`, `Receptionist`)
- `Cash` payments mark the invoice `Paid` immediately and require no transaction ID
- `Barcode` payments require a `transactionId` and create a `Pending` payment awaiting manual verification
- Verify a pending Barcode payment by payment ID (`PATCH /api/payments/:id/verify`) or by invoice ID (`PATCH /api/payments/invoice/:invoiceId/verify`) — `SuperAdmin`, `Manager`, `Receptionist` only
- Atomic invoice claim prevents duplicate collection/verification and rolls back cleanly if payment creation fails
- Payment summary (`revenueThisMonth`, `revenueToday`, `todayPaymentCount`, `methodBreakdown`, `pendingInvoices`, `pendingAmount`, `pendingVerification`) and Pending vs Collected tabs

### Profile
- Accessible to all authenticated roles at `/profile`
- Update display name and phone (`PUT /api/auth/profile`)
- Change password with current-password verification and strength meter (`PUT /api/auth/change-password`)
- Displays role badge, assigned hotel, and account status

### Dashboard & Form UX
- Role-aware KPIs (total/occupied/available rooms, guests, bookings today, monthly revenue, pending payments) and quick actions
- Add/Edit forms (`Room`, `Guest`, `Booking`, `Hotel`, `User`) with inline field validation, disabled submit state while submitting, and server error banners
- Skeleton loaders, empty/error states with retry, and React Query hover prefetching

---

## Project Structure

```text
HMS/
├── .gitignore
├── AGENTS.md
├── README.md
├── docs/
│   ├── database-design.md     # MongoDB collection structures
│   ├── requirements.md        # functional & non-functional requirements
│   └── use-case-diagram.md
├── server/
│   ├── config/
│   │   ├── constants.js
│   │   └── db.js
│   ├── controllers/             # auth, booking, dashboard, guest, hotel, invoice, payment, room, user
│   ├── middleware/              # asyncHandler.js, auth.js, errorHandler.js
│   ├── models/                  # Booking, Guest, Hotel, Invoice, InvoiceCounter, Payment, Room, User
│   ├── routes/                  # 9 Express route modules
│   ├── scripts/
│   │   └── migrateInvoiceNumbers.js
│   ├── seed/
│   │   ├── seedUsers.js         # seeds 2 hotels + 7 accounts (3 staff per hotel + SuperAdmin)
│   │   └── seedData.js          # legacy sample-data seeder (see seeding caveat below)
│   ├── utils/
│   │   ├── invoiceNumber.js
│   │   └── scope.js
│   ├── .env.example
│   ├── package.json
│   └── server.js
└── client/
    ├── public/
    ├── src/
    │   ├── api/axios.js
    │   ├── assets/
    │   ├── components/          # Button, EmptyState, ErrorState, FieldError, Navbar, ProtectedRoute, TableSkeleton
    │   ├── config/constants.js
    │   ├── context/             # AuthContext.jsx, HotelScopeContext.js, HotelProvider.jsx
    │   ├── hooks/               # useBookings, useDashboardStats, useGuests, useHotels, useInvoices, usePayments, useRooms, useScopedPage, useUsers
    │   ├── pages/               # Auth, Bookings, Dashboard, Guests, Hotels, Invoices, Payments, Profile, Rooms, Users, Unauthorized
    │   ├── utils/formValidation.js
    │   ├── App.css
    │   ├── App.jsx
    │   ├── index.css
    │   └── main.jsx
    ├── .env.example
    ├── eslint.config.js
    ├── index.html
    ├── package.json
    ├── vercel.json              # SPA rewrite: /(.*) -> /index.html
    └── vite.config.js
```

---

## Setup & Installation

### Prerequisites
- Node.js 20+ (ESM)
- MongoDB (Atlas or local instance; transactions in booking creation require a replica set / Atlas cluster)

### 1. Backend Setup
```bash
cd server
npm install
cp .env.example .env
```

Configure `server/.env` (see [`server/.env.example`](server/.env.example)):
```env
PORT=9000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_secret_key
CORS_ORIGINS=http://localhost:5173,http://localhost:3000
```

### CORS & Environment

| Variable | Required | Default | Description |
|---|---|---|---|
| `PORT` | No | `9000` | Express HTTP port |
| `MONGO_URI` | Yes | — | MongoDB connection string |
| `JWT_SECRET` | Yes | — | Secret used to sign/verify JWTs |
| `CORS_ORIGINS` | No | `http://localhost:5173,http://localhost:3000` | Preferred comma-separated allowed CORS origins (no trailing slash). `CLIENT_URL` is supported as a backward-compatible fallback. `https://*.vercel.app` previews are also accepted over HTTPS. |
| `CLIENT_URL` | No | — | Legacy alias for `CORS_ORIGINS` (ignored when `CORS_ORIGINS` is set) |
| `NODE_ENV` | No | — | When set to `production`, `npm run seed` refuses to run |

CORS details (`server/server.js`): trailing slashes are normalized (e.g. `https://app.vercel.app/` matches `https://app.vercel.app`), an explicit `OPTIONS` preflight handler is registered before routes, `credentials: true` is enabled, and methods `GET, POST, PUT, PATCH, DELETE, OPTIONS` plus headers `Content-Type, Authorization` are allowed. Requests without an `Origin` header (curl, health checks, server-to-server) are allowed.

### 2. Seed the Database (optional)
Run from `server/`:
```bash
# Wipes users & hotels, then creates 2 hotels (Hotel Himalaya, Hotel Summit) and 7 demo users (3 staff per hotel + SuperAdmin)
npm run seed
```
- `npm run seed` refuses to run when `NODE_ENV=production` **or** when any rooms, guests, bookings, invoices, or payments already exist (use a clean non-production DB).
- `npm run seed-data` is a legacy fixture script: it has **no** `NODE_ENV` guard, creates its own hotels/users (`superadmin@hms.com` / `password123`), and uses older room types/statuses that do not match the current `Room` model enum (`Standard`/`Deluxe`/`Suite`, `Available`/`Occupied`). Prefer `npm run seed`; do not run `seed-data` against a live or production database.
- For upgrading existing databases created before sequential invoice numbers, run `npm run migrate:invoice-numbers`.

Start the backend dev server:
```bash
npm run dev
```

### 3. Frontend Setup
```bash
cd ../client
npm install
cp .env.example .env
npm run dev
```

Configure `client/.env` (see [`client/.env.example`](client/.env.example)):
```env
VITE_API_URL=http://localhost:9000/api
```

| Variable | Required | Default | Description |
|---|---|---|---|
| `VITE_API_URL` | No | `http://localhost:9000/api` | Base URL for backend API requests. **Must include `/api`** — all API calls omit `/api` and Axios joins `baseURL + path` (e.g. `/auth/login`). Vite bakes this in at build time. |

### 4. Access the App
- **Local frontend:** `http://localhost:5173`
- **Local backend API:** `http://localhost:9000` (`GET /` returns the running message; `GET /health` returns `{"status":"ok"}`)
- **Hosted frontend:** `https://hotel-management-system-sable-eight.vercel.app`
- **Hosted backend API:** `https://hotel-management-system-hx4f.onrender.com`

---

## Deployment

### Hosted (Render + Vercel)

**Backend on Render** — service `hotel-management-system-hx4f` (`https://hotel-management-system-hx4f.onrender.com`):
- Build/Start command: `npm install` / `npm start` from `server/` (`server/server.js`, listens on `process.env.PORT || 9000`)
- Environment variables:
  ```env
  MONGO_URI=your_mongodb_atlas_connection_string
  JWT_SECRET=your_production_secret
  CORS_ORIGINS=https://hotel-management-system-sable-eight.vercel.app
  ```
  - `CORS_ORIGINS` is comma-separated and should contain the exact Vercel origin **without a trailing slash**. Add extra origins if you host additional frontends. `CLIENT_URL` still works as a fallback.
  - `https://*.vercel.app` preview URLs are allowed automatically; localhost dev origins are always allowed.
- Set Render **Health Check Path** to `/health` (`200 {"status":"ok"}`).
- **Gotcha:** changing Render environment variables does not affect the running instance until you **redeploy/restart** the service. On Render's free tier, the first request after inactivity may take a few seconds to wake the server (cold start).

**Frontend on Vercel** — project `hotel-management-system-sable-eight` (`https://hotel-management-system-sable-eight.vercel.app`):
- Framework preset: Vite, root directory `client/`, build command `npm run build`, output directory `dist`
- Environment variable:
  ```env
  VITE_API_URL=https://hotel-management-system-hx4f.onrender.com/api
  ```
  - **Must end with `/api`**; omitting it produces requests like `/auth/login` instead of `/api/auth/login`, and the client does not add `/api` itself.
  - Vite env vars are embedded at **build time**, so **redeploy** Vercel after adding or changing `VITE_API_URL`.
- `client/vercel.json` contains only the SPA rewrite `/(.*) -> /index.html` (no API proxy/rewrite needed).

**Verify a deployment:**
```bash
# Backend health
curl -i https://hotel-management-system-hx4f.onrender.com/health

# CORS preflight from the production frontend
curl -i -X OPTIONS https://hotel-management-system-hx4f.onrender.com/api/auth/login \
  -H "Origin: https://hotel-management-system-sable-eight.vercel.app" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: Content-Type,Authorization"
```
The preflight returns `204` with `Access-Control-Allow-Origin: https://hotel-management-system-sable-eight.vercel.app` and `Access-Control-Allow-Credentials: true`. In the browser DevTools Network tab, login should request `https://hotel-management-system-hx4f.onrender.com/api/auth/login` (never `/api/api/...`).

### Local Host Access (also available)

You can run and use the entire stack on localhost at any time:

```bash
# Terminal 1 — backend (http://localhost:9000)
cd server && npm run dev

# Terminal 2 — frontend (http://localhost:5173)
cd client && npm run dev
```

- `client/.env` is set to `VITE_API_URL=http://localhost:9000/api`, so all requests go to the local backend.
- `GET http://localhost:9000/` and `GET http://localhost:9000/health` verify the local API is up.
- Local dev origins `http://localhost:5173` and `http://localhost:3000` are always allowed by CORS. This means you can also run the frontend locally while pointing it at the deployed Render backend by temporarily setting `VITE_API_URL=https://hotel-management-system-hx4f.onrender.com/api` in `client/.env` and restarting Vite — no Render env change is needed for that direction.

---

## Demo Login Credentials

Seeded by `npm run seed` (`server/seed/seedUsers.js` — 2 hotels, 7 users):

| Role | Email | Password | Hotel |
|---|---|---|---|
| `SuperAdmin` | `superadmin@hotel.com` | `admin123` | All hotels (`null`) |
| `Manager` | `manager@hotel.com` | `manager123` | Hotel Himalaya |
| `Receptionist` | `reception@hotel.com` | `reception123` | Hotel Himalaya |
| `Accountant` | `accounts@hotel.com` | `accounts123` | Hotel Himalaya |
| `Manager` | `summitmanager@hotel.com` | `summitmanager123` | Hotel Summit |
| `Receptionist` | `summitreception@hotel.com` | `summitreception123` | Hotel Summit |
| `Accountant` | `summitaccounts@hotel.com` | `summitaccounts123` | Hotel Summit |

> Development credentials only — change or remove seeded accounts in production. (`npm run seed-data`, if ever used, creates a different set of accounts — see the seeding caveat above.)

---

## API Reference

| Method | Route | Access | Description |
|---|---|---|---|
| `GET` | `/` | Public | Root running message |
| `GET` | `/health` | Public | Health check (`{"status":"ok"}`) |
| `POST` | `/api/auth/login` | Public (rate-limited) | Login and receive JWT |
| `GET` | `/api/auth/me` | Authenticated | Current user profile |
| `PUT` | `/api/auth/profile` | Authenticated | Update name and phone |
| `PUT` | `/api/auth/change-password` | Authenticated | Change password |
| `GET` | `/api/dashboard/stats` | Authenticated | Hotel-scoped dashboard KPIs |
| `GET` | `/api/hotels` | `SuperAdmin` | List hotels (search, paginate) |
| `POST` | `/api/hotels` | `SuperAdmin` | Create hotel |
| `GET` | `/api/hotels/:id` | `SuperAdmin` | Get hotel details |
| `PUT` | `/api/hotels/:id` | `SuperAdmin` | Update hotel |
| `DELETE` | `/api/hotels/:id` | `SuperAdmin` | Delete hotel (when unreferenced) |
| `GET` | `/api/users` | `SuperAdmin` | List users (search, filter, paginate) |
| `POST` | `/api/users` | `SuperAdmin` | Create user |
| `GET` | `/api/users/:id` | `SuperAdmin` | Get user details |
| `PUT` | `/api/users/:id` | `SuperAdmin` | Update user |
| `DELETE` | `/api/users/:id` | `SuperAdmin` | Delete user |
| `PATCH` | `/api/users/:id/toggle-status` | `SuperAdmin` | Activate/deactivate user |
| `GET` | `/api/rooms` | `SuperAdmin`, `Manager`, `Receptionist` | List rooms |
| `POST` | `/api/rooms` | `SuperAdmin`, `Manager`, `Receptionist` | Create room |
| `GET` | `/api/rooms/:id` | `SuperAdmin`, `Manager`, `Receptionist` | Get room |
| `PUT` | `/api/rooms/:id` | `SuperAdmin`, `Manager`, `Receptionist` | Update room |
| `DELETE` | `/api/rooms/:id` | `SuperAdmin`, `Manager`, `Receptionist` | Delete room |
| `GET` | `/api/guests` | `SuperAdmin`, `Manager`, `Receptionist` | List guests |
| `POST` | `/api/guests` | `SuperAdmin`, `Manager`, `Receptionist` | Create guest |
| `GET` | `/api/guests/:id` | `SuperAdmin`, `Manager`, `Receptionist` | Get guest |
| `PUT` | `/api/guests/:id` | `SuperAdmin`, `Manager`, `Receptionist` | Update guest |
| `DELETE` | `/api/guests/:id` | `SuperAdmin`, `Manager`, `Receptionist` | Delete guest |
| `GET` | `/api/guests/:id/bookings` | `SuperAdmin`, `Manager`, `Receptionist` | Guest booking history |
| `GET` | `/api/bookings` | `SuperAdmin`, `Manager`, `Receptionist` | List bookings |
| `POST` | `/api/bookings` | `SuperAdmin`, `Manager`, `Receptionist` | Create booking |
| `GET` | `/api/bookings/check-availability` | `SuperAdmin`, `Manager`, `Receptionist` | Check room availability |
| `GET` | `/api/bookings/:id` | `SuperAdmin`, `Manager`, `Receptionist` | Get booking |
| `PATCH` | `/api/bookings/:id/status` | `SuperAdmin`, `Manager`, `Receptionist` | Transition booking status |
| `DELETE` | `/api/bookings/:id` | `SuperAdmin`, `Manager`, `Receptionist` | Delete non-checked-in booking |
| `POST` | `/api/invoices/booking/:bookingId` | `SuperAdmin`, `Manager`, `Receptionist` | Generate invoice |
| `GET` | `/api/invoices/booking/:bookingId` | Authenticated | Get invoice by booking |
| `GET` | `/api/invoices` | Authenticated | List invoices |
| `POST` | `/api/payments/collect` | `SuperAdmin`, `Manager`, `Receptionist` | Collect payment (`Cash` or `Barcode`) |
| `PATCH` | `/api/payments/invoice/:invoiceId/verify` | `SuperAdmin`, `Manager`, `Receptionist` | Verify pending Barcode payment by invoice |
| `PATCH` | `/api/payments/:id/verify` | `SuperAdmin`, `Manager`, `Receptionist` | Verify pending Barcode payment by payment ID |
| `GET` | `/api/payments` | Authenticated | List payments (filter by method/status, paginate) |
| `GET` | `/api/payments/summary` | Authenticated | Payment summary & breakdown |
| `GET` | `/api/payments/:id` | Authenticated | Get payment details |

---

## Known Limitations

- `Barcode` is a prototype payment flow: the user enters a `transactionId` after "scanning & paying", and staff manually verify the pending payment. There is no live payment gateway verification or webhooks.
- QR code images are generated via the public `api.qrserver.com` service.
- `npm run seed-data` is a legacy fixture script that does not match the current `Room` enum/validation; prefer `npm run seed` on a clean DB.
- No automated test suite or CI pipeline is configured yet.
- JWT is stored in `localStorage` rather than an `HttpOnly` cookie.
