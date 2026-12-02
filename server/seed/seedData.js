import mongoose from "mongoose";
import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import Hotel from "../models/Hotel.js";
import Room from "../models/Room.js";
import Guest from "../models/Guest.js";
import Booking from "../models/Booking.js";
import Invoice from "../models/Invoice.js";
import InvoiceCounter from "../models/InvoiceCounter.js";
import Payment from "../models/Payment.js";
import User from "../models/User.js";
import { nextInvoiceNumber } from "../utils/invoiceNumber.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, "../.env") });

await mongoose.connect(process.env.MONGO_URI);

const atMidnight = (offsetDays) => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offsetDays);
  return date;
};

try {
  const hotels = await Hotel.find({
    name: { $in: ["Hotel Himalaya", "Hotel Summit"] },
  });
  const himalaya = hotels.find((hotel) => hotel.name === "Hotel Himalaya");
  const summit = hotels.find((hotel) => hotel.name === "Hotel Summit");

  const accountant = await User.findOne({ email: "accounts@hotel.com" });
  const manager = await User.findOne({ email: "manager@hotel.com" });

  if (!himalaya || !summit || !accountant || !manager) {
    console.error("Required hotels or users are missing. Run `npm run seed` first.");
    process.exit(1);
  }

  await Payment.deleteMany({});
  await Invoice.deleteMany({});
  await InvoiceCounter.deleteMany({});
  await Booking.deleteMany({});
  await Guest.deleteMany({});
  await Room.deleteMany({});

  const hotelPlans = [
    {
      hotel: himalaya,
      rooms: [
        { roomNumber: "101", roomType: "Standard", pricePerNight: 3500 },
        { roomNumber: "102", roomType: "Deluxe", pricePerNight: 5500 },
        { roomNumber: "103", roomType: "Suite", pricePerNight: 9000 },
      ],
      guests: [
        {
          name: "Aarav Sharma",
          email: "aarav.sharma@example.com",
          phone: "9801000001",
          address: "Baneshwor, Kathmandu",
          idProof: "Citizenship",
          idNumber: "1234567890",
        },
        {
          name: "Priya Gurung",
          email: "priya.gurung@example.com",
          phone: "9801000002",
          address: "Lazimpat, Kathmandu",
          idProof: "Passport",
          idNumber: "0987654321",
        },
      ],
    },
    {
      hotel: summit,
      rooms: [
        { roomNumber: "201", roomType: "Standard", pricePerNight: 3200 },
        { roomNumber: "202", roomType: "Deluxe", pricePerNight: 5200 },
        { roomNumber: "203", roomType: "Suite", pricePerNight: 8500 },
      ],
      guests: [
        {
          name: "Bikash Thapa",
          email: "bikash.thapa@example.com",
          phone: "9801000003",
          address: "Lakeside, Pokhara",
          idProof: "License",
          idNumber: "1122334455",
        },
        {
          name: "Sneha Karki",
          email: "sneha.karki@example.com",
          phone: "9801000004",
          address: "Damside, Pokhara",
          idProof: "Citizenship",
          idNumber: "5566778899",
        },
      ],
    },
  ];

  const bookings = [];
  const methods = ["Cash", "Khalti", "eSewa"];

  for (const plan of hotelPlans) {
    const rooms = await Room.insertMany(
      plan.rooms.map((room) => ({ ...room, hotel: plan.hotel._id }))
    );
    const guests = await Guest.insertMany(
      plan.guests.map((guest) => ({ ...guest, hotel: plan.hotel._id }))
    );

    const bookingPlans = [
      { guest: guests[0], room: rooms[0], checkIn: -10, checkOut: -7, status: "CheckedOut" },
      { guest: guests[1], room: rooms[1], checkIn: -1, checkOut: 2, status: "CheckedIn" },
      { guest: guests[0], room: rooms[2], checkIn: 5, checkOut: 8, status: "Booked" },
    ];

    for (const bookingPlan of bookingPlans) {
      const booking = new Booking({
        hotel: plan.hotel._id,
        guest: bookingPlan.guest._id,
        room: bookingPlan.room._id,
        checkIn: atMidnight(bookingPlan.checkIn),
        checkOut: atMidnight(bookingPlan.checkOut),
        pricePerNight: bookingPlan.room.pricePerNight,
        status: bookingPlan.status,
      });
      await booking.save();

      bookings.push({
        booking,
        hotel: plan.hotel,
        guest: bookingPlan.guest,
        room: bookingPlan.room,
      });
    }
  }

  const occupiedRoomIds = bookings
    .filter(({ booking }) => booking.status === "CheckedIn")
    .map(({ booking }) => booking.room);

  await Room.updateMany(
    { _id: { $in: occupiedRoomIds } },
    { $set: { status: "Occupied" } }
  );

  let transactionCounter = 1;

  for (const { booking, hotel, guest, room } of bookings) {
    const isPaid = booking.status !== "Booked";
    const method = isPaid ? methods[transactionCounter % methods.length] : null;
    const transactionId =
      isPaid && method !== "Cash"
        ? `TXN-${String(transactionCounter).padStart(4, "0")}`
        : null;

    const invoiceNumber = await nextInvoiceNumber(hotel._id);

    const invoice = await Invoice.create({
      booking: booking._id,
      guest: guest._id,
      room: room._id,
      hotel: hotel._id,
      invoiceNumber,
      paymentStatus: isPaid ? "Paid" : "Pending",
      paymentMethod: method,
      transactionId,
      paidAt: isPaid ? new Date() : null,
      collectedBy: isPaid ? accountant._id : null,
      guestName: guest.name,
      roomNumber: room.roomNumber,
      roomType: room.roomType,
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      days: booking.days,
      pricePerNight: booking.pricePerNight,
      totalAmount: booking.totalAmount,
    });

    if (isPaid) {
      await Payment.create({
        invoice: invoice._id,
        booking: booking._id,
        hotel: hotel._id,
        amount: invoice.totalAmount,
        method,
        status: "Paid",
        transactionId,
        collectedBy: transactionCounter % 2 === 0 ? manager._id : accountant._id,
        paidAt: invoice.paidAt,
      });
    }

    transactionCounter += 1;
  }

  const roomCount = await Room.countDocuments();
  const guestCount = await Guest.countDocuments();
  const bookingCount = await Booking.countDocuments();
  const invoiceCount = await Invoice.countDocuments();
  const paymentCount = await Payment.countDocuments();

  console.log("Seed data complete!");
  console.log(`${roomCount} rooms, ${guestCount} guests, ${bookingCount} bookings`);
  console.log(`${invoiceCount} invoices, ${paymentCount} payments`);
  process.exit(0);
} catch (error) {
  console.error("Seed data failed:", error.message);
  process.exit(1);
}
