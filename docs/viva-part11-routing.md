# Viva Prep — Routing (Definition, Express Routing, React Router)

> Simple explanation first, with the real technical terms kept in. This answers: "What is routing?", "How did you use routing in this project?", and "Did you use Express routing?"

---

## 1. What is routing?

**Simple version**
> "Routing means deciding **which code should run when a user goes to a certain URL/path**."

**Technical version**
> "Routing is the mechanism that maps an incoming request to the correct handler. On the backend, a route matches a **URL path + HTTP method** (like `GET /api/rooms`) to middleware/controller functions. On the frontend, a route matches a **browser URL** to a React page/component."

**One-line answer:**
> *"Routing maps a URL (and HTTP method) to the right handler."*

---

## 2. Did we use Express routing? **Yes.**

We used **Express routing** on the backend in two ways.

### A. App-level routes (`server/server.js`)

```js
app.get("/", (req, res) => {
  res.json({ message: "Hotel Management API is running" });
});

app.get("/health", (req, res) => {
  res.status(200).json({ status: "ok" });
});
```

### B. Modular route files with `express.Router()` (main pattern)

`server/server.js` mounts feature routers under base paths:

```js
app.use("/api/auth", authRoutes);
app.use("/api/hotels", hotelRoutes);
app.use("/api/users", userRoutes);
app.use("/api/rooms", roomRoutes);
app.use("/api/guests", guestRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/dashboard", dashboardRoutes);
```

Each route file creates a router object and defines endpoints.

**Example — `server/routes/authRoutes.js`:**
```js
import express from "express";
import { loginUser, getMe, updateProfile, changePassword } from "../controllers/authController.js";
import { protect } from "../middleware/auth.js";

const router = express.Router(); // router object

router.post("/login", loginUser);
router.get("/me", protect, getMe);
router.put("/profile", protect, updateProfile);
router.put("/change-password", protect, changePassword);

export default router;
```

**Example — `server/routes/bookingRoutes.js`:**
```js
const router = express.Router();

router.use(protect);                                           // auth middleware for all routes below
router.use(allowRoles("SuperAdmin", "Manager", "Receptionist")); // role middleware
router.get("/check-availability", checkRoomAvailability);      // GET  /api/bookings/check-availability
router.post("/", createBooking);                               // POST /api/bookings
router.get("/", getAllBookings);                               // GET  /api/bookings
router.get("/:id", getBookingById);                            // GET  /api/bookings/:id
router.patch("/:id/status", updateBookingStatus);              // PATCH /api/bookings/:id/status
router.delete("/:id", deleteBooking);                          // DELETE /api/bookings/:id

export default router;
```

**What this shows (Express routing concepts used):**
- **`express.Router()`** — creates a mini/modular router for one feature.
- **`app.use("/api/bookings", bookingRoutes)`** — mounts the router at a base path (`/` inside the router becomes `/api/bookings/`).
- **HTTP method routing** — `router.get()`, `router.post()`, `router.put()`, `router.patch()`, `router.delete()`.
- **Route params** — `:id` captures dynamic values (available as `req.params.id`).
- **Route middleware** — `protect` and `allowRoles(...)` run before the controller to check JWT auth and role permission.
- **Controller handler** — the final function (e.g. `createBooking`) handles the request and sends the response.

---

## 3. Frontend routing (React Router) — also used

We also used **client-side routing** with **React Router 7** (`react-router-dom`) in `client/src/App.jsx`.

```jsx
import { Routes, Route, Navigate } from "react-router-dom";
import { ProtectedRoute, RoleRoute } from "./components/ProtectedRoute";

<Routes>
  {/* Public */}
  <Route path="/login" element={<Login />} />
  <Route path="/unauthorized" element={<Unauthorized />} />

  {/* Protected / role-based */}
  <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />

  <Route path="/rooms" element={
    <RoleRoute allowedRoles={["SuperAdmin", "Manager", "Receptionist"]}>
      <Rooms />
    </RoleRoute>
  } />
  <Route path="/rooms/edit/:id" element={
    <RoleRoute allowedRoles={["SuperAdmin", "Manager"]}>
      <EditRoom />
    </RoleRoute>
  } />
  <Route path="/invoices/:bookingId" element={
    <ProtectedRoute><InvoiceDetail /></ProtectedRoute>
  } />
</Routes>
```

**What this shows (React Router concepts used):**
- **`Routes` + `Route`** — maps browser URL paths to React page components.
- **SPA routing** — navigation changes the page without a full browser reload (Single Page Application).
- **Dynamic route params** — `/rooms/edit/:id`, `/invoices/:bookingId`.
- **Route guards** — `ProtectedRoute` checks login; `RoleRoute` checks allowed roles and shows Access Denied/redirect when not allowed.
- **Public vs protected routes** — `/login` is public; most pages require authentication.

---

## 4. Frontend vs Backend routing in this project

| Aspect | Frontend routing | Backend routing |
|---|---|---|
| Library | React Router 7 (`react-router-dom`) | Express 4 (`express.Router()`) |
| Where | `client/src/App.jsx` | `server/server.js` + `server/routes/*.js` |
| Maps | Browser URL → React page/component | API URL + HTTP method → middleware/controller |
| Example | `/rooms/edit/:id` → `<EditRoom />` | `PATCH /api/bookings/:id/status` → `protect` → `allowRoles` → `updateBookingStatus` |
| Purpose | Show the correct screen to the user | Run the correct API logic and return JSON |
| Auth check | `ProtectedRoute` / `RoleRoute` (UI guard) | `protect` / `allowRoles` (real API security) |

---

## 5. One full example (both routings together)

When a Receptionist edits booking status:

1. **React Router (frontend)** routes browser URL `/bookings` to the `Bookings` page.
2. The page sends an API request: `PATCH /api/bookings/123/status`.
3. **Express routing (backend)** matches:
   - `app.use("/api/bookings", bookingRoutes)` in `server/server.js`
   - `router.patch("/:id/status", updateBookingStatus)` in `server/routes/bookingRoutes.js`
4. Middleware runs: `protect` (JWT auth) → `allowRoles("SuperAdmin","Manager","Receptionist")`.
5. `updateBookingStatus` controller runs and returns JSON.
6. React Query updates/refetches data and the UI refreshes.

---

## 6. Quick viva Q&A

**Q1. What is routing?**
> *"Routing is mapping a URL/path to the correct handler. In backend APIs it also matches the HTTP method."*

**Q2. Did you use Express routing?**
> *"Yes. I used `app.get()` in `server/server.js` for `/` and `/health`, and modular Express routers with `express.Router()` for all `/api/*` feature routes mounted with `app.use()`."*

**Q3. Why use `express.Router()` instead of putting all routes in `server.js`?**
> *"It keeps routes modular and clean — each feature (auth, rooms, bookings, etc.) has its own route file, then `server.js` mounts them."*

**Q4. What is a route parameter? Give an example.**
> *"A dynamic value in the URL path. Example: `/api/bookings/:id` gives `req.params.id` on the backend; `/rooms/edit/:id` is matched by React Router on the frontend."*

**Q5. How is routing related to security in your project?**
> *"Both layers check access. React Router uses `ProtectedRoute`/`RoleRoute` for UI access, but the real security is Express route middleware: `protect` verifies JWT and `allowRoles(...)` enforces role permissions before the controller runs."*

**Q6. Is React Router the same as Express routing?**
> *"No. React Router is frontend/client-side routing (URL → page component in the browser, SPA). Express routing is backend/server-side routing (HTTP request → API middleware/controller)."*

---

**Golden viva rule:** *"React Router shows the right page; Express Router runs the right API handler."*
