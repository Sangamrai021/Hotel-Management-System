import dotenv from "dotenv";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import Payment from "../models/Payment.js";
import Invoice from "../models/Invoice.js";

dotenv.config();

const OLD_METHODS = ["Khalti", "eSewa"];
const NEW_METHOD = "Barcode";

// Prototype note: transaction IDs are not unique. If upgrading an existing DB, drop the
// old unique index once: db.payments.dropIndex("transactionId_1")

const run = async () => {
  const apply = process.argv.includes("--apply");

  await connectDB();

  const [paymentCount, invoiceCount] = await Promise.all([
    Payment.countDocuments({ method: { $in: OLD_METHODS } }),
    Invoice.countDocuments({ paymentMethod: { $in: OLD_METHODS } }),
  ]);

  console.log(`Mode: ${apply ? "APPLY" : "DRY-RUN"}`);
  console.log(`Payments to migrate: ${paymentCount}`);
  console.log(`Invoices to migrate: ${invoiceCount}`);

  if (!apply) {
    console.log("No changes written. Re-run with --apply to migrate.");
    await mongoose.disconnect();
    return;
  }

  const [paymentResult, invoiceResult] = await Promise.all([
    Payment.updateMany({ method: { $in: OLD_METHODS } }, { $set: { method: NEW_METHOD } }),
    Invoice.updateMany({ paymentMethod: { $in: OLD_METHODS } }, { $set: { paymentMethod: NEW_METHOD } }),
  ]);

  console.log(`Payments migrated: ${paymentResult.modifiedCount}`);
  console.log(`Invoices migrated: ${invoiceResult.modifiedCount}`);

  await mongoose.disconnect();
};

run().catch(async (err) => {
  console.error("Migration failed:", err.message);
  try {
    await mongoose.disconnect();
  } catch {
    // ignore disconnect errors
  }
  process.exit(1);
});
