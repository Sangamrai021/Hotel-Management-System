# HMS: Hotel Management System (MERN, multi-tenant)

## Stack
- server/: Node ESM, Express 4, Mongoose 8, JWT, bcryptjs
- client/: React 19, Vite, React Router 7, Axios, TanStack Query 5, plain CSS

## Rules
- DO NOT add new features. Only fix, harden, and polish existing ones.
- Do not change API response shapes unless I ask.
- Every Room/Guest/Booking/Invoice/Payment is scoped to a hotel.
  Non-SuperAdmin users always use req.user.hotel; SuperAdmin may pass hotelId.
- Roles: SuperAdmin, Manager, Receptionist, Accountant (enforced by protect + allowRoles).
- Use ESM imports. Match existing code style. No new dependencies unless I approve.
- After each change, tell me which files changed and how to test it manually.
- Before editing risky areas (bookings, payments, auth), show a plan and wait for approval.

## Known weak points (work through in order)
See PROJECT_ANALYSIS.md section 4.