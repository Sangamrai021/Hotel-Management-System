# Viva Prep — Part 7: Security Measures

> Same format as Parts 1–6: **Simple version** first (easy to say out loud), then **Technical version** (use these words when the professor pushes deeper). Ends with **self-generated viva Q&A** (questions + model answers). All controls come from `server/server.js`, `server/middleware/`, `server/utils/scope.js`, `server/controllers/authController.js`, and `client/src/api/axios.js`.

---

## 1. "What security does your project have?" (30-second answer)

> "Security is built in **layers**: first **authentication** (JWT + bcrypt login), then **authorization** (4 roles via `allowRoles` + hotel-level isolation via `resolveHotelId`), then **input safety** (schema validation, `express-mongo-sanitize`, `ObjectId.isValid()`), then **attack protection** (Helmet headers, login rate limit, controlled CORS, 50kb body limit), and finally **client handling** (`401` auto-logout, React auto-escaping for XSS)."

---

## 2. Authentication — "How do users log in safely?"

**Simple version**
> "When a staff member logs in, the server finds their account by email, checks the password with **bcrypt** (passwords are never stored as plain text), checks that the account is **active**, and gives back a **JWT token** — like a digital ID card valid for 7 days. On every later request, the browser sends that token in the `Authorization: Bearer ...` header, and the server verifies it before doing anything."

**Technical version** (`server/controllers/authController.js`, `server/middleware/auth.js`, `server/config/constants.js`)
1. `POST /api/auth/login` → rate limiter → checks `email` and `password` present.
2. `User.findOne({ email })` → rejects unknown email with a generic `"Invalid credentials"` (doesn't reveal which accounts exist).
3. `isActive` check → deactivated accounts are blocked.
4. `bcrypt.compare(password, user.password)` → **10 salted rounds** (`BCRYPT_ROUNDS = 10`); hashes are never returned.
5. Updates `lastLogin` (audit trail) → `jwt.sign({ id, role }, JWT_SECRET, { expiresIn: "7d" })`.
6. `protect` middleware on all private routes: reads `Bearer` token → `jwt.verify()` → reloads user with `.select("-password")` → rejects if user was deleted or deactivated → sets `req.user`.
7. `changePassword` requires the **current password** and enforces **min 8 characters** (`PASSWORD_MIN_LENGTH = 8`) before re-hashing.

**Why JWT + bcrypt? (simple + technical)**
> *"JWT is **stateless** — the server doesn't keep a session table, so the API can scale easily and works across frontend/backend hosting. bcrypt is **salted and slow on purpose**, so even if the database is leaked, passwords can't be read directly."*

---

## 3. Authorization — "How do you stop a user from doing things they shouldn't?"

**Simple version**
> "Two checks. First **role**: Admin, Manager, Receptionist, and Accountant each have different allowed actions — for example only Admin can create hotels and staff, and Accountant can only view. Second **hotel**: staff can only see and change their **own hotel's** data; even if they paste another hotel's ID into the URL, the server says `403 Access denied`."

**Technical version** — two independent layers:
- **RBAC (Role-Based Access Control):** `allowRoles("SuperAdmin", "Manager", ...)` on every Express route (`server/routes/*.js`) + `RoleRoute` / `ProtectedRoute` in `client/src/App.jsx` with an Access Denied page. UI guards are for UX; the API middleware is the real enforcement.
- **Multi-tenant hotel scoping:** `resolveHotelId(req)` (`server/utils/scope.js`) locks non-Admin users to `req.user.hotel`; `SuperAdmin` (`hotel: null`) may pass `?hotelId=...` (validated with `ObjectId.isValid()`). Every controller also does a **per-record hotel check** before read/update/delete → `403` on foreign IDs.
- **Admin self-protection:** `userController.js` blocks changing the role of a `SuperAdmin`, deactivating one, or deleting one — prevents locking yourself out.

### 401 vs 403 — memorise this difference

| Code | Meaning | Example |
|---|---|---|
| **401 Unauthorized** | *Who are you?* Not logged in / bad or expired token / deactivated account | No `Bearer` token, or JWT expired |
| **403 Forbidden** | *I know you, but you can't do this* | Accountant tries `DELETE /api/rooms/:id`, or Manager passes another hotel's ID |

---

## 4. "How do you prevent SQL injection?" ← professor will ask this exact wording

**Simple + honest answer (this is the safest way to answer):**
> "We use **MongoDB, not SQL**, so classic SQL injection (`' OR '1'='1'`) doesn't apply — there is no SQL query string. But MongoDB has its own version called **NoSQL / operator injection**, where an attacker sends `{"email": {"$ne": null}}` or `{"$gt": ""}` to trick a query. I prevent it in four ways:
> 1. **`express-mongo-sanitize`** (`server/server.js`) strips keys containing `$` or `.` from `req.body`, `req.params`, and `req.query` before any controller runs.
> 2. **Mongoose typed schemas** cast input to declared types — a String field cannot become a query operator object; invalid IDs fail casting (`CastError` → `400`).
> 3. **`mongoose.Types.ObjectId.isValid()`** is checked on IDs and `hotelId` before queries.
> 4. **Authentication + `protect`** means an attacker must have a valid JWT before reaching almost any query.
>
> *If I had used MySQL, I would use **parameterized queries / prepared statements** (or an ORM) and never concatenate user input into SQL strings — the same principle: never let user input become query structure.*"

**Concrete example to show on the board:**
```
Attack payload:  POST /api/auth/login   { "email": { "$ne": null }, "password": { "$ne": null } }
Without sanitize: User.findOne({ email: { $ne: null } }) → matches any user!
With express-mongo-sanitize: $ keys are removed → email is undefined → 400 "Email and password are required"
```
> *"Because `mongoSanitize()` runs before the routes in `server/server.js`, that payload never reaches the query."*

---

## 5. "How do you prevent XSS (Cross-Site Scripting)?"

**Simple version**
> "XSS means someone types JavaScript into a text field — like a guest name `<script>alert(1)</script>` — and it runs in another user's browser. React **automatically escapes** text when showing it, so it displays as plain text instead of running as code. I also don't use `dangerouslySetInnerHTML` anywhere in the client."

**Technical version**
> "All user-controlled values (guest names, room descriptions, hotel names, invoice snapshots) are rendered through **React JSX text interpolation**, which applies contextual escaping via DOM text nodes — no raw HTML injection. There is **no `dangerouslySetInnerHTML` or `innerHTML`** in `client/src`, and no rich-text/WYSIWYG input that could carry HTML. Server-side, Mongoose schema `trim`/regex constraints reject malformed names (e.g. `NAME_REGEX = /^[a-zA-Z\s]+$/`), and **`helmet()`** sets HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Content-Security-Policy` defaults) that reduce browser-side attack surface."

**Honest trade-off if challenged about `localStorage` JWT:**
> "The main XSS risk in this design is not rendering — it's that the JWT is stored in **`localStorage`**, so if an XSS flaw ever appeared, script could read the token. For production hardening I would move the token to an **`HttpOnly` + `Secure` + `SameSite` cookie**, which JavaScript cannot read. I kept `localStorage` + `Authorization: Bearer` for this academic build because it is simpler with separate Vercel/Render origins, and it also means there is **no CSRF risk** (cookies aren't used for auth)."

---

## 6. Other security controls in `server/server.js`

| Control | Where | What it does (simple + technical) |
|---|---|---|
| **Helmet** | `app.use(helmet())` | Sets safe HTTP response headers (clickjacking, MIME sniffing, etc.) |
| **Login rate limit** | `app.use("/api/auth/login", loginLimiter)` | Max **10 attempts / 15 minutes** per IP (`LOGIN_MAX_ATTEMPTS`, `LOGIN_WINDOW_MS`) → stops brute-force password guessing; `app.set("trust proxy", 1)` gets the real IP behind Render's proxy |
| **CORS** | `corsOptions` + `app.options("*", cors(corsOptions))` | Only allows localhost dev origins, `CORS_ORIGINS`, and `https://*.vercel.app`; disallowed origins get no CORS headers; restricts methods/headers; explicit preflight for Express 4; safe with Bearer-token auth |
| **Body limit** | `express.json({ limit: "50kb" })` | Prevents oversized payload / memory-exhaustion requests |
| **Mongo sanitize** | `app.use(mongoSanitize())` | Strips `$` and `.` operator keys |
| **Central error handler** | `server/middleware/errorHandler.js` | Maps `ValidationError`, `CastError`, duplicate key `11000`, `TokenExpiredError`, `JsonWebTokenError` to clean `{ message }` — no stack traces or DB internals leaked |
| **Client `401` interceptor** | `client/src/api/axios.js` | On `401`, clears `token`, `user`, `selectedHotelId`, sets `sessionExpired=1` → redirects to Login with a session-expired message |

---

## 7. Quick table: "Attack → Defense → File"

| Threat | Defense | File |
|---|---|---|
| Stolen password / brute force | bcrypt (10 rounds) + login rate limit (10/15 min) | `authController.js`, `server.js` |
| Fake or expired token | `jwt.verify()` + user existence & `isActive` check + 7-day expiry | `middleware/auth.js` |
| Doing another role's action | `allowRoles(...)` + `RoleRoute` | `routes/*.js`, `client/src/App.jsx` |
| Seeing another hotel's data | `resolveHotelId` + per-record `403` checks | `utils/scope.js`, `controllers/*.js` |
| SQL / NoSQL injection | `express-mongo-sanitize`, Mongoose schemas, `ObjectId.isValid()` | `server.js`, `models/*.js` |
| XSS | React auto-escaping, no `innerHTML`, Helmet headers | `client/src`, `server.js` |
| Cross-origin abuse | Whitelist CORS + `*.vercel.app` regex + preflight | `server.js` |
| Big payload / crash | 50kb JSON limit + `asyncHandler` + `errorHandler` | `server.js`, `middleware/errorHandler.js` |

---

## 8. Honest limitations to volunteer (shows maturity)

- JWT is in **`localStorage`**, not `HttpOnly` cookies (XSS token-theft risk; no CSRF risk).
- No **automated security tests or CI** yet; checks were manual (login, `403` scoping, CORS preflight against the live Render API).
- Barcode/QR payment verification is **manual** (prototype), not gateway-verified.
- No email verification / password reset / 2FA (out of academic scope).

**One-paragraph answer to memorise:**
> *"Security is layered. Authentication uses JWT signed with `JWT_SECRET` (7 days) and bcrypt-hashed passwords (10 rounds), with `isActive` checked on every request. Authorization has two parts: `allowRoles` for the four roles and `resolveHotelId` plus per-record checks for hotel-level isolation, returning `403` on cross-hotel access. For injection, since we use MongoDB, I prevent NoSQL operator injection with `express-mongo-sanitize`, typed Mongoose schemas, and `ObjectId.isValid()` — in MySQL the equivalent would be parameterized queries. XSS is prevented by React's automatic escaping and Helmet headers, and the API is further protected by login rate limiting, whitelisted CORS, a 50kb body limit, and centralized error handling. For production I would move JWT to HttpOnly cookies and add automated security tests."*

---

## 9. Self-Generated Viva Q&A (Questions + Model Answers)

### Q1. What is the difference between authentication and authorization?
> *"Authentication = **who are you** (JWT + bcrypt login, `protect` → `401`). Authorization = **what are you allowed to do** (`allowRoles` + hotel scoping → `403`)."*

### Q2. What is the difference between `protect` and `allowRoles`?
> *"`protect` verifies the JWT, reloads `req.user` from `User` with `.select('-password')`, and blocks missing/invalid/expired tokens or deactivated accounts with `401`. `allowRoles(...)` checks `req.user.role` against the allowed list and blocks with `403`."*

### Q3. Why JWT and not server-side sessions?
> *"JWT is **stateless** — no session store on the server, so the API scales easily and works with separate Vercel/Render hosting. It is signed with `JWT_SECRET` and expires in 7 days; bcrypt (10 salted rounds) protects stored passwords."*

### Q4. A Manager sends `GET /api/rooms/<ID-of-Hotel-Summit-room>` while logged into Hotel Himalaya. What happens?
> *"`resolveHotelId(req)` returns the Manager's `req.user.hotel` (Hotel Himalaya); the controller compares `room.hotel` against it and returns **`403 Access denied`** — a guessed or pasted foreign ObjectId cannot leak data."*

### Q5. Can an Accountant delete a room or collect a payment?
> *"No. `allowRoles` on those routes only permits `SuperAdmin`, `Manager`, `Receptionist`; the Accountant's UI also hides those actions. Accountant can only view dashboard, invoices, and payments."*

### Q6. How do you prevent SQL injection?
> *"We use MongoDB, so classic SQL injection doesn't apply; the equivalent risk is **NoSQL operator injection**. `express-mongo-sanitize` strips `$`/`.` keys, Mongoose typed schemas and `ObjectId.isValid()` reject malformed inputs, and `protect` requires a valid JWT. In MySQL I'd use **parameterized queries / prepared statements**."*

### Q7. Show a NoSQL injection payload and what stops it.
> *"`{"email": {"$ne": null}, "password": {"$ne": null}}` to `/api/auth/login`. Without sanitize, `User.findOne({ email: { $ne: null } })` could match a user. `mongoSanitize()` removes `$` keys before routes, so `email` is undefined and login returns `400`."*

### Q8. How do you prevent XSS?
> *"React auto-escapes all rendered text (JSX text interpolation), there is no `dangerouslySetInnerHTML` / `innerHTML` in `client/src`, Mongoose regexes reject malformed names, and `helmet()` sets safe HTTP headers."*

### Q9. What is your honest remaining XSS-related weakness?
> *"The JWT is in `localStorage`, so an XSS flaw could let script read it. For production I'd move to `HttpOnly` + `Secure` + `SameSite` cookies (and then add CSRF protection). Because we use Bearer headers, the current design has no CSRF risk."*

### Q10. Why is CORS configured the way it is?
> *"`corsOptions` allows localhost dev origins, `CORS_ORIGINS`, and `https://*.vercel.app` (for Vercel previews), restricts methods/headers, and explicitly handles `OPTIONS` preflight for Express 4. Disallowed origins get no CORS headers, so browsers block them."*

### Q11. How do you protect the login endpoint from brute force?
> *"`express-rate-limit` on `/api/auth/login`: max 10 attempts per 15 minutes per IP, with `app.set('trust proxy', 1)` so Render's proxy IP is handled correctly. Passwords are also bcrypt-hashed (10 rounds) and login errors are generic."*

### Q12. What happens when the JWT expires?
> *"`jwt.verify` throws `TokenExpiredError`; `errorHandler` maps it to `401`, and the Axios interceptor clears `token`, `user`, and `selectedHotelId`, sets `sessionExpired=1`, and sends the user to Login."*

### Q13. Can a deactivated staff member keep using an old token?
> *"No — `protect` reloads the user from the database on every request and rejects with `401 'Your account has been deactivated'` when `isActive` is false, even if the JWT signature is still valid."*

### Q14. How do you avoid leaking internal errors to attackers?
> *"`asyncHandler` forwards async errors to a centralized `errorHandler`, which maps `ValidationError`, `CastError`, `11000`, and JWT errors to clean `{ message }` JSON responses — no stack traces or database internals."*

---

## Self-test — model answers

1. **Difference between `protect` and `allowRoles`:** *"`protect` = authentication (verify JWT, load `req.user`, `401`); `allowRoles` = authorization (check role, `403`)."*
2. **Manager pastes another hotel's room ID:** *"`resolveHotelId` locks to `req.user.hotel`, controller compares `room.hotel` → `403 Access denied`."*
3. **NoSQL injection payload `{"email": {"$ne": null}}`:** *"`express-mongo-sanitize` strips `$` keys before routes → `email` undefined → `400`; Mongoose schemas + `ObjectId.isValid()` add protection; MySQL equivalent is parameterized queries."*
4. **XSS defense + remaining risk:** *"React auto-escaping, no `dangerouslySetInnerHTML`, Helmet headers; remaining risk is JWT in `localStorage` → move to `HttpOnly` cookies in production (which would then need CSRF protection)."*

---

**Memory hook:** *"Authenticate (JWT + bcrypt) → Authorize (roles + hotel scope) → Sanitize (schemas + sanitize) → Harden (Helmet, rate limit, CORS) → Escape (React)."*
