import InvoiceCounter from "../models/InvoiceCounter.js";

const INVOICE_PREFIX = "INV";
const SEQUENCE_PAD = 5;

export const getInvoiceYear = (date = new Date()) => date.getFullYear();

export const formatInvoiceNumber = (year, sequence) =>
  `${INVOICE_PREFIX}-${year}-${String(sequence).padStart(SEQUENCE_PAD, "0")}`;

export const nextInvoiceNumber = async (hotelId, invoiceDate = new Date()) => {
  const counter = await InvoiceCounter.findOneAndUpdate(
    { _id: hotelId.toString() },
    { $inc: { seq: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );

  return formatInvoiceNumber(getInvoiceYear(invoiceDate), counter.seq);
};
