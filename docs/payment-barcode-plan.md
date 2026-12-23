# Payment Integration Plan (Barcode + Cash)

## Goal
Barcode/QR payment flow (prototype) while keeping Cash. Two options only: **Barcode** and **Cash**.

## Decisions
- Method name: `Barcode`.
- Flow A (prototype): Cash = immediate Paid. Barcode = submit any txn ID (dummy ok) -> Pending verification -> staff verifies & collects -> Paid (counted only when Paid).
- QR: client-side QR image URL encoding `HMS Payment | Hotel | Invoice | Guest | Amount: Rs ...` (no gateway, no secrets).
- Verify permission: `SuperAdmin`, `Manager`, `Receptionist`.
- Transaction IDs are prototype-only (non-empty required, reusable).

## Changes
1. `server/models/Payment.js` - method enum `["Cash","Barcode"]`; unique per invoice; txn IDs not unique (prototype).
2. `server/models/Invoice.js` - `paymentMethod` enum `["Cash","Barcode",null]`.
3. `server/controllers/paymentController.js` - whitelist Cash/Barcode; trim/validate txnId; Cash=>Paid (atomic claim). Barcode=>Pending. `verifyPayment`/`verifyPaymentByInvoice` (atomic, idempotent, role-guarded).
4. `server/routes/paymentRoutes.js` - `PATCH /payments/:id/verify` and `PATCH /payments/invoice/:invoiceId/verify`.
5. `client/src/hooks/usePayments.js` - collect/verify helpers + cache invalidation.
6. `client/src/pages/Payments/Payments.jsx` - 2 methods, dynamic QR for Barcode, prototype txn input, Pending/Verify & Collect UX.
7. `client/src/pages/Invoices/InvoiceDetail.jsx` - same collect/QR/verify/status display.
8. `server/seed/seedData.js` - Barcode sample data.

## Security/Integrity
- Server-side validation; status set server-side only.
- Unique payment per invoice; atomic claim/verify.
- Hotel scoped by `resolveHotelId`/user hotel; role guards for collect/verify.
- No payment gateway credentials or secrets stored.

## Manual Test
- [ ] Cash collects, no txn id, counted
- [ ] Barcode requires txn id, QR updates
- [ ] Barcode submit => Pending, not counted
- [ ] Verify & Collect => Paid, counted; duplicate/second verify blocked
- [ ] Double collect blocked
- [ ] Dummy/reused txn id allowed (prototype)
