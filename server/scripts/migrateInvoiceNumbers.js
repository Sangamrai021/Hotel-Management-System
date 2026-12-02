import mongoose from "mongoose";
import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import Invoice from "../models/Invoice.js";
import InvoiceCounter from "../models/InvoiceCounter.js";
import { formatInvoiceNumber, getInvoiceYear } from "../utils/invoiceNumber.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, "../.env") });

const INDEX_NAME = "hotel_1_invoiceNumber_1";

Invoice.schema.set("autoIndex", false);

try {
  await mongoose.connect(process.env.MONGO_URI);

  const invoices = await Invoice.find()
    .select("_id hotel invoiceDate createdAt")
    .sort({ hotel: 1, invoiceDate: 1, createdAt: 1, _id: 1 })
    .lean();

  const groups = new Map();
  for (const invoice of invoices) {
    const hotelId = invoice.hotel.toString();
    if (!groups.has(hotelId)) groups.set(hotelId, []);
    groups.get(hotelId).push(invoice);
  }

  const invoiceOperations = [];
  const counterMax = new Map();

  for (const [hotelId, hotelInvoices] of groups) {
    let sequence = 0;

    for (const invoice of hotelInvoices) {
      sequence += 1;
      const invoiceDate = invoice.invoiceDate || invoice.createdAt || new Date();
      const invoiceNumber = formatInvoiceNumber(
        getInvoiceYear(invoiceDate),
        sequence
      );

      invoiceOperations.push({
        updateOne: {
          filter: { _id: invoice._id },
          update: { $set: { invoiceNumber } },
        },
      });
    }

    counterMax.set(hotelId, sequence);
  }

  let existingIndexes = [];
  try {
    existingIndexes = await Invoice.collection.indexes();
  } catch (error) {
    if (error.code !== 26) throw error;
  }

  const existingNumberIndex = existingIndexes.find(
    (index) => index.key?.hotel === 1 && index.key?.invoiceNumber === 1
  );
  if (existingNumberIndex) {
    await Invoice.collection.dropIndex(existingNumberIndex.name);
    console.log(`Dropped existing index: ${existingNumberIndex.name}`);
  }

  if (invoiceOperations.length) {
    await Invoice.bulkWrite(invoiceOperations);
  }

  const counterOperations = [...counterMax.entries()].map(([hotelId, seq]) => ({
    updateOne: {
      filter: { _id: hotelId },
      update: { $max: { seq } },
      upsert: true,
    },
  }));

  if (counterOperations.length) {
    await InvoiceCounter.bulkWrite(counterOperations);
  }

  await Invoice.collection.createIndex(
    { hotel: 1, invoiceNumber: 1 },
    { unique: true, name: INDEX_NAME }
  );

  console.log(`Backfilled ${invoiceOperations.length} invoice number(s).`);
  for (const [hotelId, seq] of counterMax.entries()) {
    const lastInvoice = groups.get(hotelId).at(-1);
    const lastNumber = formatInvoiceNumber(
      getInvoiceYear(lastInvoice.invoiceDate || lastInvoice.createdAt),
      seq
    );
    console.log(`  Hotel ${hotelId}: ${seq} invoice(s), last ${lastNumber}`);
  }
  console.log(`Created unique index: ${INDEX_NAME}`);
} catch (error) {
  console.error(`Invoice number migration failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
