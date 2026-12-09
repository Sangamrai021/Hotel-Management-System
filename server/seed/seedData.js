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

if (process.env.NODE_ENV === "production") {
  console.error("Refusing to run seedData in production (NODE_ENV=production).");
  process.exit(1);
}

const atMidnight = (offsetDays) => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offsetDays);
  return date;
};

const PRESET_GUESTS = [
  [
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
    {
      name: "Nabin Adhikari",
      email: "nabin.adhikari@example.com",
      phone: "9801000003",
      address: "Patan, Lalitpur",
      idProof: "License",
      idNumber: "2233445566",
    },
  ],
  [
    {
      name: "Bikash Thapa",
      email: "bikash.thapa@example.com",
      phone: "9801000004",
      address: "Lakeside, Pokhara",
      idProof: "License",
      idNumber: "1122334455",
    },
    {
      name: "Sneha Karki",
      email: "sneha.karki@example.com",
      phone: "9801000005",
      address: "Damside, Pokhara",
      idProof: "Citizenship",
      idNumber: "5566778899",
    },
    {
      name: "Rohan Basnet",
      email: "rohan.basnet@example.com",
      phone: "9801000006",
      address: "Mahendrapul, Pokhara",
      idProof: "Passport",
      idNumber: "6677889900",
    },
  ],
];

const buildRoomsForHotel = (hotelIndex) => {
  const base = (hotelIndex + 1) * 100;
  const priceOffset = hotelIndex * 300;
  return [
    { roomNumber: String(base + 1), roomType: "Standard", pricePerNight: Math.max(1, 3500 - priceOffset) },
    { roomNumber: String(base + 2), roomType: "Deluxe", pricePerNight: Math.max(1, 5500 - priceOffset) },
    { roomNumber: String(base + 3), roomType: "Suite", pricePerNight: Math.max(1, 9000 - priceOffset) },
    { roomNumber: String(base + 4), roomType: "Standard", pricePerNight: Math.max(1, 3800 - priceOffset) },
  ];
};

const buildGuestsForHotel = (hotelIndex, city) => {
  if (PRESET_GUESTS[hotelIndex]) return PRESET_GUESTS[hotelIndex];

  const proofs = ["Citizenship", "Passport", "License"];
  return [0, 1, 2].map((idx) => {
    const seq = hotelIndex * 10 + idx + 1;
    return {
      name: `Sample Guest ${String.fromCharCode(65 + hotelIndex)}${String.fromCharCode(65 + idx)}`,
      email: `guest${seq}@example.com`,
      phone: `9802${String(seq).padStart(6, "0")}`,
      address: city || "Kathmandu",
      idProof: proofs[idx % proofs.length],
      idNumber: `${70000000 + seq}`,
    };
  });
};

try {
  await mongoose.connect(process.env.MONGO_URI);

  const hotels = await Hotel.find({}).sort({ createdAt: 1 });
  if (hotels.length === 0) {
    console.error("No hotels found. Run `npm run seed` first.");
    process.exitCode = 1;
  } else {
    const collectors = await User.find({
      role: { $in: ["SuperAdmin", "Manager", "Receptionist"] },
      isActive: true,
    });
    const superAdmin = collectors.find((u) => u.role === "SuperAdmin");

    if (collectors.length === 0) {
      console.error("No collector users found. Run `npm run seed` first.");
      process.exitCode = 1;
    } else {
      await Payment.deleteMany({});
      await Invoice.deleteMany({});
      await InvoiceCounter.deleteMany({});
      await Booking.deleteMany({});
      await Guest.deleteMany({});
      await Room.deleteMany({});

      const createdBookings = [];

      for (let hotelIndex = 0; hotelIndex < hotels.length; hotelIndex += 1) {
        const hotel = hotels[hotelIndex];
        const hotelStaff = collectors.filter(
          (u) => u.hotel && u.hotel.toString() === hotel._id.toString()
        );
        const collector = hotelStaff[0] || superAdmin || collectors[0];

        const rooms = await Room.insertMany(
          buildRoomsForHotel(hotelIndex).map((room) => ({ ...room, hotel: hotel._id }))
        );
        const guests = await Guest.insertMany(
          buildGuestsForHotel(hotelIndex, hotel.city).map((guest) => ({ ...guest, hotel: hotel._id }))
        );

        const bookingPlans = [
          {
            guest: guests[0],
            room: rooms[0],
            checkIn: -10,
            checkOut: -7,
            status: "CheckedOut",
            invoiceMode: "Paid",
          },
          {
            guest: guests[1],
            room: rooms[1],
            checkIn: -1,
            checkOut: 2,
            status: "CheckedIn",
            invoiceMode: "Paid",
          },
          {
            guest: guests[2],
            room: rooms[2],
            checkIn: 4,
            checkOut: 7,
            status: "Booked",
            invoiceMode: "Pending",
          },
          {
            guest: guests[0],
            room: rooms[3],
            checkIn: 10,
            checkOut: 12,
            status: "Cancelled",
            invoiceMode: "None",
          },
        ];

        for (const bookingPlan of bookingPlans) {
          const booking = new Booking({
            hotel: hotel._id,
            guest: bookingPlan.guest._id,
            room: bookingPlan.room._id,
            checkIn: atMidnight(bookingPlan.checkIn),
            checkOut: atMidnight(bookingPlan.checkOut),
            pricePerNight: bookingPlan.room.pricePerNight,
            status: bookingPlan.status,
          });
          await booking.save();

          createdBookings.push({
            booking,
            hotel,
            guest: bookingPlan.guest,
            room: bookingPlan.room,
            collector,
            invoiceMode: bookingPlan.invoiceMode,
          });
        }
      }

      const occupiedRoomIds = createdBookings
        .filter(({ booking }) => booking.status === "CheckedIn")
        .map(({ booking }) => booking.room);

      if (occupiedRoomIds.length > 0) {
        await Room.updateMany(
          { _id: { $in: occupiedRoomIds } },
          { $set: { status: "Occupied" } }
        );
      }

      const methods = ["Cash", "Khalti", "eSewa"];
      let transactionCounter = 1;

      for (const item of createdBookings) {
        if (item.invoiceMode === "None") continue;

        const { booking, hotel, guest, room, collector, invoiceMode } = item;
        const isPaid = invoiceMode === "Paid";
        const method = isPaid ? methods[(transactionCounter - 1) % methods.length] : null;
        const transactionId =
          isPaid && method !== "Cash"
            ? `TXN-${String(transactionCounter).padStart(4, "0")}`
            : null;
        const paidAt = isPaid ? new Date() : null;
        const invoiceDate = new Date();
        const invoiceNumber = await nextInvoiceNumber(hotel._id, invoiceDate);

        const invoice = await Invoice.create({
          booking: booking._id,
          guest: guest._id,
          room: room._id,
          hotel: hotel._id,
          invoiceNumber,
          paymentStatus: isPaid ? "Paid" : "Pending",
          paymentMethod: method,
          transactionId,
          paidAt,
          collectedBy: isPaid ? collector._id : null,
          guestName: guest.name,
          roomNumber: room.roomNumber,
          roomType: room.roomType,
          checkIn: booking.checkIn,
          checkOut: booking.checkOut,
          days: booking.days,
          pricePerNight: booking.pricePerNight,
          totalAmount: booking.totalAmount,
          invoiceDate,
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
            collectedBy: collector._id,
            paidAt,
          });
        }

        transactionCounter += 1;
      }

      const [roomCount, guestCount, bookingCount, invoiceCount, paymentCount] = await Promise.all([
        Room.countDocuments(),
        Guest.countDocuments(),
        Booking.countDocuments(),
        Invoice.countDocuments(),
        Payment.countDocuments(),
      ]);

      console.log(`Seed data complete across ${hotels.length} hotel(s)!`);
      console.log(`${roomCount} rooms, ${guestCount} guests, ${bookingCount} bookings`);
      console.log(`${invoiceCount} invoices, ${paymentCount} payments`);
    }
  }
} catch (error) {
  console.error("Seed data failed:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
