# Viva Prep — Folder Structure, `.env`, `client/src`, `public`, and `server`

> Simple explanation first, with the real technical terms kept in. This answers: "Explain your project folder structure", "What does `.env` do?", and "What is inside `src`, `public`, and `server`?"

---

## 1. Top-level folder structure

```text
HMS/
├── client/                 # Frontend (React + Vite) — what the user sees in the browser
├── server/                 # Backend (Node/Express API) — business logic + database access
├── docs/                   # Project/viva documentation (.md files)
├── README.md               # Main project guide (setup, deploy, API, demo accounts)
├── AGENTS.md               # Rules/instructions for AI coding agent (project conventions)
└── .git/                   # Git history (commits/branches) — not app code
```

| Folder/File | Simple meaning | Technical meaning |
|---|---|---|
| `client/` | Frontend website code | React 19 + Vite app; runs on `localhost:5173` in dev, deployed on Vercel |
| `server/` | Backend/server code | Node.js (ESM) + Express 4 REST API; runs on `localhost:9000`, deployed on Render |
| `docs/` | Notes/report/viva files | Markdown documentation (`requirements.md`, viva parts, bonus Q&A) |
| `README.md` | Project instructions | Setup, env vars, CORS/deployment, demo logins, API reference |
| `AGENTS.md` | Project rules for coding agent | Constraints: no new features unless asked, hotel scoping, ESM, no API shape changes, plan before risky auth/booking/payment edits |
| `.git/` | Version history | Local Git repository metadata and commit history |

---

## 2. What does `.env` do?

**Simple version**
> "`.env` is a file that stores **secret settings/config values** outside your code — like the database link, JWT secret, and API URL. The app reads these values when it starts."

**Technical version**
> "`.env` holds **environment-specific configuration** as key-value pairs. The backend loads it with `dotenv` (`process.env.*`), and the frontend (Vite) exposes variables prefixed with `VITE_` at **build time**. This keeps secrets out of source code and lets the same codebase run on **localhost**, Render, and Vercel by changing only environment values."

**Why it matters**
- Keeps secrets out of code (e.g. `JWT_SECRET`, `MONGO_URI` should not be hardcoded in `.js` files).
- Same code, different environments (local dev vs cloud hosting).
- `.env` should not be shared publicly; **`.env.example`** is committed as a safe template showing required keys.

### `server/.env` (backend) — from `server/.env.example`

| Variable | Example | What it does |
|---|---|---|
| `PORT` | `9000` | Port where the Express server listens |
| `MONGO_URI` | `mongodb+srv://...` | MongoDB connection string (Atlas/local DB address) |
| `JWT_SECRET` | `your_secret_key` | Secret key used to **sign and verify JWT tokens** |
| `CORS_ORIGINS` | `http://localhost:5173,...` | Allowed frontend origins (comma-separated), for CORS |

How it's used: `server/server.js` calls `dotenv.config()` and reads `process.env.PORT`, `process.env.MONGO_URI`, `process.env.JWT_SECRET`, `process.env.CORS_ORIGINS`.

### `client/.env` (frontend, Vite) — from `client/.env.example`

| Variable | Example | What it does |
|---|---|---|
| `VITE_API_URL` | `http://localhost:9000/api` | Base URL for all API requests from React/Axios |

Important Vite rules:
- Frontend env vars must start with **`VITE_`** to be exposed to browser code.
- Vite **bakes** this value into the build at **build time** (after changing it on Vercel, you must **redeploy**).
- It must end with **`/api`** because Axios uses it as `baseURL` and route calls omit `/api` (e.g. `/auth/login`).

---

## 3. `client/src/` — frontend source code

`src/` is where the real React app code lives.

```text
client/src/
├── api/            # Axios setup (HTTP client)
├── assets/         # Images/static imports used by React code
├── components/     # Reusable UI pieces
├── config/         # Frontend constants/config values
├── context/        # Global React state (Auth, selected hotel scope)
├── hooks/          # Custom React hooks (mostly TanStack Query data hooks)
├── pages/          # Page-level screens (route views)
├── utils/          # Helper/validation functions
├── App.jsx         # Main app component + route definitions
├── main.jsx        # React entry point (mounts app to DOM)
├── index.css       # Global styles
└── App.css         # App-level styles
```

| Path | What's inside | Purpose |
|---|---|---|
| `api/axios.js` | Axios instance | Sets `baseURL` from `VITE_API_URL`, attaches `Authorization: Bearer <token>`, handles global `401` auto-logout |
| `assets/` | `hero.png`, `react.svg`, `vite.svg` | Static images/SVGs imported by React components |
| `components/` | `Navbar.jsx`, `ProtectedRoute.jsx`, `Button.jsx`, `EmptyState.jsx`, `ErrorState.jsx`, `FieldError.jsx`, `TableSkeleton.jsx` | Reusable UI building blocks (not full pages): navigation, route guards, loading/empty/error/form UI |
| `config/constants.js` | Frontend constants | Shared UI/config values |
| `context/` | `AuthContext.jsx`, `HotelProvider.jsx`, `HotelScopeContext.js` | Global state: login/token/user (`localStorage`) and SuperAdmin selected-hotel scope |
| `hooks/` | `useBookings.js`, `useGuests.js`, `useRooms.js`, `useInvoices.js`, `usePayments.js`, `useUsers.js`, `useHotels.js`, `useDashboardStats.js`, `useScopedPage.js` | Reusable data logic; TanStack Query hooks for fetch/mutate + cache invalidation and hotel-scoped page behavior |
| `pages/` | Route screens by feature | Actual UI pages shown by React Router |
| `utils/formValidation.js` | Validation helpers | Centralized client-side form validation (Room/Guest/Booking/Hotel/User) |
| `App.jsx` | Routes | Defines which URL renders which page and which role can access it (`ProtectedRoute` / `RoleRoute`) |
| `main.jsx` | Entry point | Mounts React app into the DOM and wraps providers (Router/Query/Auth etc.) |
| `index.css`, `App.css` | Styles | Global and app-level CSS (plain CSS, no UI library) |

### `pages/` (actual screens)

| Folder/File | Purpose |
|---|---|
| `Auth/Login.jsx` | Login page |
| `Dashboard/Dashboard.jsx` | 7 KPI dashboard |
| `Rooms/Rooms.jsx`, `AddRoom.jsx`, `EditRoom.jsx` | Room list/add/edit |
| `Guests/Guests.jsx`, `AddGuest.jsx`, `EditGuest.jsx` | Guest list/add/edit |
| `Bookings/Bookings.jsx`, `AddBooking.jsx` | Booking list/create |
| `Invoices/Invoices.jsx`, `InvoiceDetail.jsx` | Invoice list/detail/print |
| `Payments/Payments.jsx` | Payment collection, verification, summary |
| `Hotels/Hotels.jsx`, `AddHotel.jsx`, `EditHotel.jsx` | Hotel management (SuperAdmin) |
| `Users/Users.jsx`, `AddUser.jsx`, `EditUser.jsx` | Staff account management (SuperAdmin) |
| `Profile/Profile.jsx` | Profile + change password |
| `Unauthorized.jsx` | Access Denied screen |

---

## 4. `client/public/` — static public files

**Simple version**
> "`public/` contains files that are served **as-is** to the browser. They are not React components and are not bundled like `src/` imports."

**Technical version**
> "Vite serves `public/` assets directly at the site root. Use it for static files that should keep a fixed public path (like favicons/icons). Files in `src/assets/` are usually imported into JS/CSS and processed by the build."

Current files:

| File | Purpose |
|---|---|
| `favicon.svg` | Browser tab icon |
| `hotel-favicon.svg` | Hotel-themed favicon variant |
| `everest-favicon.svg` | Project/branding favicon variant |
| `icons.svg` | SVG icon asset |

---

## 5. `server/` — backend source code

`server/` is the Express API that talks to MongoDB.

```text
server/
├── config/         # App configuration (DB connection, constants)
├── controllers/    # Business logic for each feature (request handlers)
├── middleware/     # Functions that run before/around controllers (auth, errors)
├── models/         # Mongoose schemas/models (MongoDB collection structure)
├── routes/         # URL endpoints mapped to controllers + middleware
├── utils/          # Small helper functions (hotel scoping, invoice number)
├── seed/           # Scripts to insert demo/test data
├── scripts/        # Maintenance/migration scripts
├── server.js       # Main entry point (Express app setup + route mounting)
├── .env            # Local secret config (not committed publicly)
├── .env.example    # Env template (safe to commit)
└── package.json    # Server dependencies/scripts
```

| Path | What's inside | Purpose |
|---|---|---|
| `config/db.js` | MongoDB connection | Connects to MongoDB using `MONGO_URI` (`mongoose.connect`) |
| `config/constants.js` | Backend constants | `JWT_EXPIRES_IN`, `BCRYPT_ROUNDS`, `PAGE_SIZE`, login rate-limit/body-limit values, etc. |
| `models/` | `User.js`, `Hotel.js`, `Room.js`, `Guest.js`, `Booking.js`, `Invoice.js`, `Payment.js`, `InvoiceCounter.js` | Mongoose schemas/models: fields, types, `required`, `enum`, `match`, `ref`, indexes, timestamps (MongoDB collection structure) |
| `controllers/` | `authController.js`, `hotelController.js`, `userController.js`, `roomController.js`, `guestController.js`, `bookingController.js`, `invoiceController.js`, `paymentController.js`, `dashboardController.js` | Feature/business logic: validate input, check role/hotel scope, query/update DB, return JSON |
| `routes/` | `authRoutes.js`, `hotelRoutes.js`, `userRoutes.js`, `roomRoutes.js`, `guestRoutes.js`, `bookingRoutes.js`, `invoiceRoutes.js`, `paymentRoutes.js`, `dashboardRoutes.js` | Maps API endpoints (e.g. `/api/bookings`) to middleware + controller functions |
| `middleware/auth.js` | `protect`, `allowRoles` | JWT authentication (`401`) and role-based authorization (`403`) |
| `middleware/asyncHandler.js` | Async wrapper | Forwards async controller errors to the central error handler |
| `middleware/errorHandler.js` | Central error handler | Maps `ValidationError`, `CastError`, `11000`, JWT errors to clean JSON `{ message }` |
| `utils/scope.js` | `resolveHotelId(req)` | Multi-tenancy rule: non-Admin locked to `req.user.hotel`; SuperAdmin may pass `hotelId` |
| `utils/invoiceNumber.js` | `nextInvoiceNumber()` | Sequential per-hotel invoice number (`INV-YYYY-00001`) using atomic counter |
| `seed/seedUsers.js` | Demo seed script | Creates 2 hotels + 7 demo users (safe guard; refuses on existing/live data) |
| `seed/seedData.js` | Legacy fixture seed | Older script (has caveats; do not run on live/production DB) |
| `scripts/migrateInvoiceNumbers.js` | Migration script | One-time upgrade for older invoice-number format |
| `server.js` | Server entry point | Loads env, connects DB, configures middleware (helmet, CORS, JSON limit, sanitize, rate limit), mounts routes, exposes `/` and `/health`, listens on `PORT` |

---

## 6. How the pieces connect (one request flow)

Example: **Receptionist creates a booking**

1. `client/src/pages/Bookings/AddBooking.jsx` submits the form.
2. `client/src/hooks/useBookings.js` (or the page mutation) uses Axios (`client/src/api/axios.js`) to send `POST /api/bookings` with `Authorization: Bearer <token>`.
3. `server/server.js` receives the request and routes it to `server/routes/bookingRoutes.js`.
4. Route runs `protect` + `allowRoles` (`server/middleware/auth.js`).
5. `server/controllers/bookingController.js` validates dates/IDs, resolves hotel scope (`utils/scope.js`), runs the MongoDB transaction, and uses `Booking`/`Room` models (`server/models/`).
6. Server returns JSON; React Query invalidates bookings/rooms/dashboard cache and the UI refreshes.

**One-line summary:** *"UI (`client/src`) calls API (`server/routes`) → middleware checks auth/role → controller applies business rules → model talks to MongoDB → response updates the UI; `.env` supplies environment config."*
