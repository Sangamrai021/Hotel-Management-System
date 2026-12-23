import express from "express";
import {
  collectPayment,
  verifyPayment,
  verifyPaymentByInvoice,
  getAllPayments,
  getPaymentById,
  getPaymentSummary,
} from "../controllers/paymentController.js";
import { protect, allowRoles } from "../middleware/auth.js";

const router = express.Router();

router.use(protect);

// Only SuperAdmin, Manager, Receptionist can collect/verify payment
router.post("/collect", allowRoles("SuperAdmin", "Manager", "Receptionist"), collectPayment);
router.patch("/invoice/:invoiceId/verify", allowRoles("SuperAdmin", "Manager", "Receptionist"), verifyPaymentByInvoice);
router.patch("/:id/verify", allowRoles("SuperAdmin", "Manager", "Receptionist"), verifyPayment);

// All roles can view payments
router.get("/", getAllPayments);
router.get("/summary", getPaymentSummary);
router.get("/:id", getPaymentById);

export default router;