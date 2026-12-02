import mongoose from "mongoose";

const invoiceCounterSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    seq: { type: Number, required: true, default: 0 },
  },
  { versionKey: false }
);

const InvoiceCounter = mongoose.model("InvoiceCounter", invoiceCounterSchema);
export default InvoiceCounter;
