# HMS (Hotel Management System) — Project Analysis

A full-stack **MERN multi-tenant hotel admin panel** with role-based access, bookings, invoices and payments.

---

## Table of Contents
1. [Tools & Technology Stack](#1-tools--technology-stack)
2. [Features](#2-features)
3. [Important Information to Continue](#3-important-information-to-continue)
4. [Known Gaps / Bugs](#4-known-gaps--bugs)
5. [Roadmap to Make It More Dynamic](#5-roadmap-to-make-it-more-dynamic)

---

## 1. Tools & Technology Stack

### Backend (`/server`)

| Area | Tool / Version |
|---|---|
| Runtime | Node.js (ESM, `"type": "module"`) |
| Framework | Express.js `^4.19` |
| Database | MongoDB Atlas |
| ODM | Mongoose `^8.4` |
| Auth | JSON Web Tokens (`jsonwebtoken ^9`) |
| Password hashing | `bcryptjs ^2.4` |
| Middleware | `cors`, `dotenv`, `express.json()` |
| Dev | `nodemon`, npm scripts |

**Backend npm scripts**
- `npm start` → `node server.js`
- `npm run dev` → `nodemon server.js`
- `npm run seed` → `node seed/seedUsers.js`
- `npm run seed-data` → `node seed/seedData.js`

### Frontend (`/client`)

| Area | Tool / Version |
|---|---|
| UI library | React `^19.2` |
| Build tool | Vite `^8` |
| Routing | React Router DOM `^7.17` |
| HTTP client | Axios `^1.17` (interceptors for token + 401 redirect) |
| Server-state | TanStack React Query `^5.101` (caching, prefetch, invalidation) |
| Styling | Plain global CSS (`index.css`, `App.css`) + inline CSS-in-JS objects |
| Lint | ESLint `^10` + react-hooks / react-refresh plugins |

**Frontend npm scripts**
- `npm run dev` → `vite`
- `npm run build` → `vite build`
- `npm run lint` → `eslint .`
- `npm run preview` → `vite preview`

### Infrastructure / Operations
- **Frontend:** Vercel
- **Backend:** Render
- **Database:** MongoDB Atlas

### Not Present
- TypeScript
- Test framework (no Jest / Vitest / Supertest)
- CI/CD workflows
- Docker
- Swagger / OpenAPI docs
- Validation library (manual regex only)

### Environment Variables (`server/.env`)
```env
PORT=9000
JWT_SECRET=<secret>
MONGO_URI=<mongodb_atlas_connection_string>
```

---

## 2. Features

### Authentication & RBAC
- JWT login (`POST /api/auth/login`), 7-day tokens, stored in `localStorage`
- 4 roles: `SuperAdmin`, `Manager`, `Receptionist`, `Accountant`
- Route guards: `ProtectedRoute` + `RoleRoute` (`client/src/components/ProtectedRoute.jsx`)
- Server-side `protect` + `allowRoles` middleware (`server/middleware/auth.js`)
- Account activation/deactivation, `lastLogin` tracking, password change, profile update
- Auto-redirect to login on 401 (Axios response interceptor)

### Multi-tenancy (Hotel-scoped)
- `Hotel` model; every Room/Guest/Booking/Invoice/Payment belongs to a hotel
- Non-SuperAdmin users are locked to `req.user.hotel`; SuperAdmin can pass `hotelId`
- Hotel CRUD with staff/room counts; delete blocked if staff exist
- SuperAdmin has no hotel (`hotel = null`) and sees all hotels

### User Management (SuperAdmin only)
- CRUD users, role assignment, hotel assignment, activate/deactivate toggle
- Guards: cannot delete/deactivate self or SuperAdmin, cannot demote SuperAdmin
- Search by name/email, filter by role/hotel, pagination

### Dashboard
- Animated KPI counters: total/occupied/available rooms, total guests, bookings today, revenue this month, pending payments
- Role-aware quick actions; SuperAdmin sees "All Hotels Overview"
- Skeleton loader + error state with retry

### Room Management
- Add / Edit / Delete rooms
- Search by room number
- Filter by type (Standard / Deluxe / Suite) and status (Available / Occupied)
- Pagination (10 per page)
- Duplicate room number blocked per hotel
- Cannot delete an occupied room

### Guest Management
- Add / Edit / Delete guests
- Search by name / email / phone
- Pagination (10 per page)
- Booking history endpoint (`GET /api/guests/:id/bookings`)
- Validation: name letters only, valid email, phone `97/98 + 8 digits` (10 total), ID numeric
- Cannot delete guest with active (Booked/CheckedIn) bookings

### Booking Management
- Create booking (guest + room + dates)
- Auto day/amount calculation via `Booking` pre-save hook
- Status flow: `Booked → CheckedIn → CheckedOut`, `Booked → Cancelled`
- Overlap/availability check, double-booking prevention
- Room status auto-syncs with booking status
- Cannot delete active check-in
- Status filter + pagination (10 per page)
- Check availability endpoint (`GET /api/bookings/check-availability`)

### Invoice Management
- Generate invoice from a booking as an **immutable snapshot** (guest/room/dates/prices frozen)
- One invoice per booking (unique index)
- Blocked for cancelled bookings
- Invoice detail page with hotel info
- Print / download as PDF via browser print

### Payment Management
- Collect payment (`Cash`, `Khalti`, `eSewa`)
- Digital payments require a transaction ID
- Marks invoice paid and records collector
- Payment method breakdown
- Summary API: monthly/today revenue, method breakdown, pending invoices/amount
- Tabs: Pending invoices vs Collected
- Collection restricted to SuperAdmin / Manager / Receptionist

### Profile
- Edit name / phone
- Change password with strength meter and current-password verification
- Displays role, hotel and account info

### UX / UI
- Responsive navbar with mobile hamburger + overlay
- Logout confirmation modal
- User dropdown with role badge
- React Query prefetch on nav hover
- `keepPreviousData` smooth pagination
- Skeleton loaders and error states
- Global 401 redirect

---

## 3. Important Information to Continue

### Data Relationships
```
Hotel  1—N  User / Room / Guest / Booking / Invoice / Payment
Booking N—1 Hotel / Guest / Room
Invoice 1—1 Booking
Payment N—1 Invoice / Booking / Hotel / User (collectedBy)
```

### Backend Structure
```
server/
├── config/db.js              # MongoDB connection
├── controllers/              # auth, hotel, user, room, guest,
│                             # booking, invoice, payment, dashboard
├── middleware/auth.js        # protect + allowRoles
├── models/                   # Admin replaced by User; Hotel, Room,
│                             # Guest, Booking, Invoice, Payment
├── routes/                   # 9 route groups
├── seed/seedUsers.js         # creates 2 hotels + 4 users (WIPES data)
├── seed/seedData.js          # currently EMPTY (connect + exit)
└── server.js                 # app entry, registers route groups
```

### Frontend Structure
```
client/src/
├── api/axios.js              # Axios instance + interceptors
├── context/AuthContext.jsx   # token/user state
├── components/               # Navbar, ProtectedRoute, Button
├── hooks/                    # useRooms, useGuests, useBookings,
│                             # useInvoices, usePayments, useHotels,
│                             # useUsers, useDashboardStats
├── pages/                    # Auth, Dashboard, Rooms, Guests,
│                             # Bookings, Invoices, Payments,
│                             # Hotels, Users, Profile, Unauthorized
├── App.jsx                   # route tree + role guards
└── main.jsx                  # QueryClientProvider + AuthProvider
```

### Backend Route Map
| Group | Base | Roles |
|---|---|---|
| Auth | `/api/auth` | public login, protected me/profile/change-password |
| Dashboard | `/api/dashboard` | all authenticated |
| Hotels | `/api/hotels` | SuperAdmin only |
| Users | `/api/users` | SuperAdmin only |
| Rooms | `/api/rooms` | SuperAdmin, Manager, Receptionist |
| Guests | `/api/guests` | SuperAdmin, Manager, Receptionist |
| Bookings | `/api/bookings` | SuperAdmin, Manager, Receptionist |
| Invoices | `/api/invoices` | all view; create excludes Accountant |
| Payments | `/api/payments` | all view; collect excludes Accountant |

### Client Route Guards (from `App.jsx`)
- `Dashboard`, `Invoices`, `Payments`, `Profile` → all authenticated
- `Rooms`, `Guests`, `Bookings` → SuperAdmin, Manager, Receptionist
- `Rooms/Add`, `Rooms/Edit` → SuperAdmin, Manager
- `Hotels`, `Users` (and their Add/Edit) → SuperAdmin only

### Validation Rules
| Field | Rule |
|---|---|
| Room Number | Must contain at least one number; letters and hyphens allowed |
| Room Price | Positive number |
| Guest Name | Letters and spaces only |
| Guest Email | Valid email, domain ≥ 4 chars |
| Guest Phone | Starts with `97` or `98`, exactly 10 digits |
| Guest ID Number | Numbers only |
| Hotel Phone | Exactly 10 digits |
| Password | Minimum 8 characters |
| Check-out Date | After check-in date |
| Booking | No overlapping dates for the same room |

### Seed / Demo Credentials (`seed/seedUsers.js`)
| Role | Email | Password |
|---|---|---|
| SuperAdmin | `superadmin@hotel.com` | `admin123` |
| Manager | `manager@hotel.com` | `manager123` |
| Receptionist | `reception@hotel.com` | `reception123` |
| Accountant | `accounts@hotel.com` | `accounts123` |

> `npm run seed` **deletes all users and hotels** before re-creating the demo set.

### Git / Config Notes
- `.env`, `README.md`, `SESSION_SUMMARY.md`, `node_modules`, `dist` are git-ignored
- API base URL is **hardcoded** in `client/src/api/axios.js:4` (localhost; production URL commented out)
- Login default credentials in README (`admin@gmail.com / admin123`) are outdated vs. seed script

---

## 4. Known Gaps / Bugs

| # | Issue | Location |
|---|---|---|
| 1 | `seedData.js` is empty — connects then exits; README falsely says it seeds rooms/guests | `server/seed/seedData.js` |
| 2 | `README.md` is stale: missing Hotels/Users/Payments/Profile/roles; wrong seed command description | `README.md` |
| 3 | `useAllHotels()` used in AddRoom/AddGuest, but `GET /api/hotels` is SuperAdmin-only → 403 for Manager/Receptionist | `client/src/hooks/useHotels.js`, `server/routes/hotelRoutes.js` |
| 4 | SuperAdmin hotel filtering exists in backend (`hotelId`) but **no UI filter** on listing pages | listing pages |
| 5 | Race condition in booking availability (check-then-create not atomic); no compound DB index | `server/controllers/bookingController.js` |
| 6 | Room set to `Occupied` at **booking creation**, not check-in — conflicts with availability logic | `bookingController.js` |
| 7 | Hotel delete checks staff only — can orphan rooms/guests/bookings/invoices | `server/controllers/hotelController.js` |
| 8 | Khalti/eSewa are **not real integrations** (only transaction ID stored); no refund flow despite `Refunded` status | `paymentController.js`, `models/Payment.js` |
| 9 | JWT stored in `localStorage` (XSS risk); no refresh token, password reset, rate limiting, helmet, or NoSQL-injection sanitization | `AuthContext.jsx`, `server.js` |
| 10 | CORS is wide open (`cors()`) | `server/server.js` |
| 11 | No automated tests, CI, centralized error handling, or structured logging | project-wide |
| 12 | Hardcoded API base URL; no `VITE_API_URL` env support | `client/src/api/axios.js` |
| 13 | No sequential invoice number (only Mongo `_id`) | `models/Invoice.js` |

---

## 5. Roadmap to Make It More Dynamic

### Quick Wins
- Add `.env` support (`VITE_API_URL`) for the frontend API base URL
- Fix and populate `seedData.js` with hotels, rooms, guests, bookings, invoices
- Update README to reflect roles, hotels, users, payments, profile
- Add SuperAdmin hotel filter UI to Rooms/Guests/Bookings/Invoices/Payments/Dashboard
- Fix 403 issue for `useAllHotels()` (make a shared hotel-list endpoint or gate the query)
- Add sequential invoice numbering
- Standardize loading skeleton + error states across all pages
- Add toast notifications instead of `alert()`

### Medium-term
- Atomic booking transaction + compound index on `room + checkIn + checkOut`
- Real Khalti/eSewa gateway integration with verification and webhooks
- Refund workflow (`Refunded` status handling)
- New modules: expenses, housekeeping, maintenance, suppliers
- Reports and CSV/Excel export (revenue, occupancy, guests)
- Activity/audit log for all mutations
- Soft deletes instead of hard deletes
- Centralized error handler + request validation middleware

### Advanced
- Migrate to TypeScript + Zod schema validation
- Add test suite (Vitest + React Testing Library + Supertest)
- Refresh-token auth with HTTP-only cookies
- Dockerize client + server; add CI/CD pipeline
- Expand role/permission matrix (granular permissions)
- Real-time dashboard updates via WebSockets / SSE
- Email/SMS notifications (booking confirmation, invoice receipt)
- Multi-currency and tax/GST support
- Guest-facing booking portal (public API + booking engine)
