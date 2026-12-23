# Payment Integration Plan (Barcode + Cash)

## Goal
Replace Khalti/eSewa with a Barcode/QR payment flow (friend-project concept) while keeping Cash. Two options only: **Barcode** and **Cash**.

## Decisions
- Method name: `Barcode` (replaces `Khalti`/`eSewa`).
- Flow A: Cash = immediate Paid. Barcode = submit txn ID -> Pending verification -> staff verifies -> Paid (counted only when Paid).
- Migration: one-off script maps existing `Khalti`/`eSewa` -> `Barcode` (dry-run then apply).
- QR: client-side QR image URL encoding `HMS Payment | Hotel | Invoice | Guest | Amount: Rs ...` (no gateway, no secrets).
- Verify permission: `SuperAdmin`, `Manager`, `Receptionist` (same as collect).

## Current State
- Models/enums: Cash/Khalti/eSewa (`server/models/Payment.js`, `server/models/Invoice.js`).
- `POST /api/payments/collect` marks invoice Paid atomically and creates Paid payment (`server/controllers/paymentController.js`).
- UI collect modals: `client/src/pages/Payments/Payments.jsx`, `client/src/pages/Invoices/InvoiceDetail.jsx`.

## Changes
1. `server/models/Payment.js` - method enum `["Cash","Barcode"]`; keep unique `transactionId` partial index + unique per invoice.
2. `server/models/Invoice.js` - `paymentMethod` enum `["Cash","Barcode",null]`.
3. `server/controllers/paymentController.js` - whitelist Cash/Barcode; trim/validate txnId; Cash=>Paid (atomic claim). Barcode=>Pending (store txnId/method, invoice not Paid). Add `verifyPayment` (atomic, idempotent, role-guarded).
4. `server/routes/paymentRoutes.js` - add `PATCH /payments/:id/verify` (`SuperAdmin,Manager,Receptionist`).
5. `server/controllers/dashboardController.js` - revenue from Paid payments only (confirm unchanged).
6. `client/src/hooks/usePayments.js` - add verify call + invalidate payments/invoices/dashboard.
7. `client/src/pages/Payments/Payments.jsx` - 2 methods, dynamic QR for Barcode, required txnId, Pending/Verify UX.
8. `client/src/pages/Invoices/InvoiceDetail.jsx` - same collect/QR/verify/status display.
9. `server/seed/seedData.js` - use Barcode.
10. `server/scripts/migratePaymentMethods.js` - dry-run/apply migration for old Khalti/eSewa records.

## Security/Integrity
- Server-side validation; status set server-side only.
- Unique transactionId; unique payment per invoice; atomic claim/verify.
- Hotel scoped by `resolveHotelId`/user hotel; role guards for collect/verify.
- No payment gateway credentials or secrets stored.

## Manual Test
- [ ] Cash collects, no txn id, counted
- [ ] Barcode requires txn id, QR updates
- [ ] Barcode submit => Pending, not counted
- [ ] Verify => Paid, counted; duplicate/second verify blocked
- [ ] Duplicate txn id rejected; double collect rejected
- [ ] Migration dry-run/apply works
