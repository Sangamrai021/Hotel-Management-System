import dotenv from "dotenv";
import mongoose from "mongoose";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import Hotel from "../models/Hotel.js";
import User from "../models/User.js";
import Room from "../models/Room.js";
import Guest from "../models/Guest.js";
import Booking from "../models/Booking.js";
import Invoice from "../models/Invoice.js";
import Payment from "../models/Payment.js";
import InvoiceCounter from "../models/InvoiceCounter.js";
import { nextInvoiceNumber } from "../utils/invoiceNumber.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, "../.env") });

const MS_PER_DAY = 1000 * 60 * 60 * 24;

// Strictly additive: never deletes or modifies existing records.
if (!process.argv.includes("--confirm")) {
  console.error("Refusing to run seedMoreData: pass --confirm to add sample data.");
  process.exit(1);
}

if (process.env.NODE_ENV === "production") {
  console.error("Refusing to run seedMoreData in production (NODE_ENV=production).");
  process.exit(1);
}

const ROOM_SPECS = {
  "Hotel Himalaya": [
    { roomNumber: "105", roomType: "Standard", pricePerNight: 3600, status: "Available", description: "Standard room with city view" },
    { roomNumber: "106", roomType: "Deluxe", pricePerNight: 5800, status: "Available", description: "Deluxe room with balcony" },
    { roomNumber: "A-102", roomType: "Suite", pricePerNight: 9500, status: "Available", description: "Spacious suite with lounge" },
  ],
  "Hotel Summit": [
    { roomNumber: "205", roomType: "Standard", pricePerNight: 3400, status: "Available", description: "Standard room near lakeside" },
    { roomNumber: "206", roomType: "Deluxe", pricePerNight: 5400, status: "Available", description: "Deluxe room with lake view" },
    { roomNumber: "A-201", roomType: "Suite", pricePerNight: 8900, status: "Available", description: "Top-floor suite with terrace" },
  ],
};

const GUEST_SPECS = {
  "Hotel Himalaya": [
    { name: "Suman Shrestha", email: "suman.shrestha@example.com", phone: "9811122233", address: "Kathmandu", idProof: "Citizenship", idNumber: "11223344" },
    { name: "Kavita Rai", email: "kavita.rai@example.com", phone: "9822233445", address: "Lalitpur", idProof: "Passport", idNumber: "4455667" },
    { name: "Dipak Khadka", email: "dipak.khadka@example.com", phone: "9844455667", address: "Bhaktapur", idProof: "License", idNumber: "55667788" },
    { name: "Meera Thapa", email: "meera.thapa@example.com", phone: "9855566778", address: "Pokhara", idProof: "Citizenship", idNumber: "66778899" },
  ],
  "Hotel Summit": [
    { name: "Bishal Gurung", email: "bishal.gurung@example.com", phone: "9861122334", address: "Pokhara", idProof: "Citizenship", idNumber: "22334455" },
    { name: "Anjali Poudel", email: "anjali.poudel@example.com", phone: "9872233446", address: "Kathmandu", idProof: "Passport", idNumber: "7788990" },
    { name: "Rakesh Chhetri", email: "rakesh.chhetri@example.com", phone: "9883344556", address: "Baglung", idProof: "License", idNumber: "88990011" },
    { name: "Sabita Koirala", email: "sabita.koirala@example.com", phone: "9894455667", address: "Pokhara", idProof: "Citizenship", idNumber: "99001122" },
  ],
};

// Dates are UTC midnight to avoid timezone drift. All windows avoid existing
// non-cancelled bookings on the referenced rooms.
const BOOKING_SPECS = {
  "Hotel Himalaya": [
    { guest: "suman.shrestha@example.com", roomNumber: "105", checkIn: "2027-01-05", checkOut: "2027-01-08", status: "CheckedOut", payment: "Cash" },
    { guest: "kavita.rai@example.com", roomNumber: "106", checkIn: "2027-01-03", checkOut: "2027-01-05", status: "CheckedOut", payment: "Cash" },
    { guest: "dipak.khadka@example.com", roomNumber: "A-102", checkIn: "2027-01-06", checkOut: "2027-01-09", status: "CheckedIn", payment: "Cash" },
    { guest: "meera.thapa@example.com", roomNumber: "104", checkIn: "2027-01-10", checkOut: "2027-01-12", status: "Booked", payment: "Barcode" },
  ],
  "Hotel Summit": [
    { guest: "bishal.gurung@example.com", roomNumber: "205", checkIn: "2027-01-04", checkOut: "2027-01-06", status: "CheckedOut", payment: "Cash" },
    { guest: "anjali.poudel@example.com", roomNumber: "206", checkIn: "2027-01-07", checkOut: "2027-01-09", status: "Booked", payment: "Cash" },
    { guest: "rakesh.chhetri@example.com", roomNumber: "A-201", checkIn: "2027-01-11", checkOut: "2027-01-14", status: "Booked", payment: "Cash" },
    { guest: "sabita.koirala@example.com", roomNumber: "203", checkIn: "2027-01-16", checkOut: "2027-01-18", status: "Booked", payment: "Barcode" },
  ],
};

const CASH_COLLECTORS = {
  "Hotel Himalaya": "manager@hotel.com",
  "Hotel Summit": "summitmanager@hotel.com",
};

const toDate = (dateStr) => new Date(`${dateStr}T00:00:00.000Z`);

const seed = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    const { host, name } = mongoose.connection;
    console.log(`Target database: ${host}/${name}`);

    const [roomCount, guestCount, bookingCount, invoiceCount, paymentCount] = await Promise.all([
      Room.countDocuments(),
      Guest.countDocuments(),
      Booking.countDocuments(),
      Invoice.countDocuments(),
      Payment.countDocuments(),
    ]);
    console.log(`Current counts — rooms: ${roomCount}, guests: ${guestCount}, bookings: ${bookingCount}, invoices: ${invoiceCount}, payments: ${paymentCount}`);

    const hotelNames = Object.keys(ROOM_SPECS);
    const hotels = await Hotel.find({ name: { $in: hotelNames } });
    const hotelByName = new Map(hotels.map((h) => [h.name, h]));
    for (const hotelName of hotelNames) {
      if (!hotelByName.has(hotelName)) throw new Error(`Required hotel not found: ${hotelName}`);
    }

    const collectors = new Map();
    for (const [hotelName, email] of Object.entries(CASH_COLLECTORS)) {
      const user = await User.findOne({ email, hotel: hotelByName.get(hotelName)._id });
      if (!user) throw new Error(`Required collector not found: ${email}`);
      collectors.set(hotelName, user._id);
    }

    let roomsAdded = 0;
    let guestsAdded = 0;
    let bookingsAdded = 0;
    let invoicesAdded = 0;
    let paymentsAdded = 0;

    // 1. Rooms — preload existing rooms, then upsert new ones by (hotel, roomNumber)
    // without touching existing rooms.
    const roomLookup = new Map();
    const existingRooms = await Room.find({ hotel: { $in: hotels.map((h) => h._id) } });
    for (const room of existingRooms) {
      const hotelName = hotelNames.find((name) => hotelByName.get(name)._id.equals(room.hotel));
      if (hotelName) roomLookup.set(`${hotelName}|${room.roomNumber}`, room);
    }
    for (const hotelName of hotelNames) {
      const hotel = hotelByName.get(hotelName);
      for (const spec of ROOM_SPECS[hotelName]) {
        const result = await Room.updateOne(
          { hotel: hotel._id, roomNumber: spec.roomNumber },
          { $setOnInsert: { hotel: hotel._id, ...spec } },
          { upsert: true }
        );
        roomsAdded += result.upsertedCount;
        const room = await Room.findOne({ hotel: hotel._id, roomNumber: spec.roomNumber });
        roomLookup.set(`${hotelName}|${spec.roomNumber}`, room);
      }
    }
    console.log(`Rooms added: ${roomsAdded}`);

    // 2. Guests — upsert by (hotel, email) without touching existing guests.
    const guestLookup = new Map();
    for (const hotelName of hotelNames) {
      const hotel = hotelByName.get(hotelName);
      for (const spec of GUEST_SPECS[hotelName]) {
        const result = await Guest.updateOne(
          { hotel: hotel._id, email: spec.email },
          { $setOnInsert: { hotel: hotel._id, ...spec } },
          { upsert: true }
        );
        guestsAdded += result.upsertedCount;
        const guest = await Guest.findOne({ hotel: hotel._id, email: spec.email });
        guestLookup.set(`${hotelName}|${spec.email}`, guest);
      }
    }
    console.log(`Guests added: ${guestsAdded}`);

    // 3. Bookings — check conflicts first, then create only missing bookings.
    for (const hotelName of hotelNames) {
      const hotel = hotelByName.get(hotelName);
      for (const spec of BOOKING_SPECS[hotelName]) {
        const guest = guestLookup.get(`${hotelName}|${spec.guest}`);
        const room = roomLookup.get(`${hotelName}|${spec.roomNumber}`);
        if (!guest || !room) {
          throw new Error(`Lookup failed for ${hotelName}: guest=${spec.guest}, room=${spec.roomNumber}`);
        }
        const checkIn = toDate(spec.checkIn);
        const checkOut = toDate(spec.checkOut);

        const existing = await Booking.findOne({ hotel: hotel._id, guest: guest._id, room: room._id, checkIn });
        if (existing) continue;

        const conflict = await Booking.findOne({
          room: room._id,
          status: { $ne: "Cancelled" },
          checkIn: { $lt: checkOut },
          checkOut: { $gt: checkIn },
        });
        if (conflict) {
          throw new Error(`Booking conflict on ${hotelName} room ${spec.roomNumber} (${spec.checkIn} → ${spec.checkOut})`);
        }

        const days = Math.ceil((checkOut - checkIn) / MS_PER_DAY);
        await Booking.create({
          hotel: hotel._id,
          guest: guest._id,
          room: room._id,
          checkIn,
          checkOut,
          pricePerNight: room.pricePerNight,
          status: spec.status,
          days,
          totalAmount: days * room.pricePerNight,
        });
        bookingsAdded += 1;
      }
    }
    console.log(`Bookings added: ${bookingsAdded}`);

    // 4. Invoices + 5. Payments — only for bookings without an invoice.
    for (const hotelName of hotelNames) {
      const hotel = hotelByName.get(hotelName);
      for (const spec of BOOKING_SPECS[hotelName]) {
        const guest = guestLookup.get(`${hotelName}|${spec.guest}`);
        const room = roomLookup.get(`${hotelName}|${spec.roomNumber}`);
        const checkIn = toDate(spec.checkIn);
        const booking = await Booking.findOne({ hotel: hotel._id, guest: guest._id, room: room._id, checkIn });
        if (!booking) throw new Error(`Booking missing for ${hotelName} / ${spec.guest} / ${spec.checkIn}`);

        const invoiceExists = await Invoice.findOne({ booking: booking._id });
        if (invoiceExists) continue;

        const isPaid = spec.payment === "Cash";
        const invoice = await Invoice.create({
          hotel: hotel._id,
          booking: booking._id,
          guest: guest._id,
          room: room._id,
          invoiceNumber: await nextInvoiceNumber(hotel._id),
          guestName: guest.name,
          roomNumber: room.roomNumber,
          roomType: room.roomType,
          checkIn: booking.checkIn,
          checkOut: booking.checkOut,
          days: booking.days,
          pricePerNight: booking.pricePerNight,
          totalAmount: booking.totalAmount,
          paymentStatus: isPaid ? "Paid" : "Pending",
          paymentMethod: spec.payment,
          transactionId: isPaid ? null : `TXN-SEED-BARCODE-${hotelName === "Hotel Himalaya" ? "1001" : "1002"}`,
          paidAt: isPaid ? new Date() : null,
          collectedBy: isPaid ? collectors.get(hotelName) : null,
        });
        invoicesAdded += 1;

        await Payment.create({
          invoice: invoice._id,
          booking: booking._id,
          hotel: hotel._id,
          amount: booking.totalAmount,
          method: spec.payment,
          status: isPaid ? "Paid" : "Pending",
          transactionId: invoice.transactionId,
          collectedBy: collectors.get(hotelName),
          paidAt: isPaid ? new Date() : null,
        });
        paymentsAdded += 1;
      }
    }
    console.log(`Invoices added: ${invoicesAdded}`);
    console.log(`Payments added: ${paymentsAdded}`);

    const [finalRooms, finalGuests, finalBookings, finalInvoices, finalPayments] = await Promise.all([
      Room.countDocuments(),
      Guest.countDocuments(),
      Booking.countDocuments(),
      Invoice.countDocuments(),
      Payment.countDocuments(),
    ]);
    console.log(`Final counts — rooms: ${finalRooms}, guests: ${finalGuests}, bookings: ${finalBookings}, invoices: ${finalInvoices}, payments: ${finalPayments}`);

    for (const hotelName of hotelNames) {
      const hotel = hotelByName.get(hotelName);
      const counter = await InvoiceCounter.findOne({ _id: hotel._id.toString() });
      console.log(`${hotelName} InvoiceCounter.seq = ${counter ? counter.seq : 0}`);
    }

    console.log("Seed more data complete!");
  } catch (error) {
    console.error("Seed more data failed:", error.message);
    console.error(error.stack);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

seed();
