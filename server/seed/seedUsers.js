import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import User from "../models/User.js";
import Hotel from "../models/Hotel.js";
import Room from "../models/Room.js";
import Guest from "../models/Guest.js";
import Booking from "../models/Booking.js";
import Invoice from "../models/Invoice.js";
import Payment from "../models/Payment.js";
import { BCRYPT_ROUNDS } from "../config/constants.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, "../.env") });

if (process.env.NODE_ENV === "production") {
  console.error("Refusing to run seedUsers in production (NODE_ENV=production).");
  process.exit(1);
}

try {
  await mongoose.connect(process.env.MONGO_URI);

  const [roomCount, guestCount, bookingCount, invoiceCount, paymentCount] = await Promise.all([
    Room.countDocuments(),
    Guest.countDocuments(),
    Booking.countDocuments(),
    Invoice.countDocuments(),
    Payment.countDocuments(),
  ]);
  if (roomCount + guestCount + bookingCount + invoiceCount + paymentCount > 0) {
    console.error("Refusing to run seedUsers: rooms/guests/bookings/invoices/payments already exist. Use a clean non-production DB.");
    process.exit(1);
  }

  await User.deleteMany({});
  await Hotel.deleteMany({});
  console.log("Cleared existing users and hotels");

  // Create hotels first
  const hotels = await Hotel.insertMany([
    {
      name: "Hotel Himalaya",
      address: "Thamel, Kathmandu",
      city: "Kathmandu",
      phone: "9800000001",
      email: "himalaya@hotel.com",
    },
    {
      name: "Hotel Summit",
      address: "Lakeside, Pokhara",
      city: "Pokhara",
      phone: "9800000002",
      email: "summit@hotel.com",
    },
  ]);

  console.log("2 Hotels created");

  const himalaya = hotels[0]._id;
  const summit = hotels[1]._id;

  // Create users
  const users = [
    {
      name: "Super Admin",
      email: "superadmin@hotel.com",
      password: await bcrypt.hash("admin123", BCRYPT_ROUNDS),
      role: "SuperAdmin",
      hotel: null,
      isActive: true,
    },
    {
      name: "Ram Sharma",
      email: "manager@hotel.com",
      password: await bcrypt.hash("manager123", BCRYPT_ROUNDS),
      role: "Manager",
      hotel: himalaya,
      isActive: true,
    },
    {
      name: "Sita Thapa",
      email: "reception@hotel.com",
      password: await bcrypt.hash("reception123", BCRYPT_ROUNDS),
      role: "Receptionist",
      hotel: himalaya,
      isActive: true,
    },
    {
      name: "Hari Poudel",
      email: "accounts@hotel.com",
      password: await bcrypt.hash("accounts123", BCRYPT_ROUNDS),
      role: "Accountant",
      hotel: himalaya,
      isActive: true,
    },
    {
      name: "Anita Gurung",
      email: "summitmanager@hotel.com",
      password: await bcrypt.hash("summitmanager123", BCRYPT_ROUNDS),
      role: "Manager",
      hotel: summit,
      isActive: true,
    },
    {
      name: "Prakash Rai",
      email: "summitreception@hotel.com",
      password: await bcrypt.hash("summitreception123", BCRYPT_ROUNDS),
      role: "Receptionist",
      hotel: summit,
      isActive: true,
    },
    {
      name: "Maya Lama",
      email: "summitaccounts@hotel.com",
      password: await bcrypt.hash("summitaccounts123", BCRYPT_ROUNDS),
      role: "Accountant",
      hotel: summit,
      isActive: true,
    },
  ];

  await User.insertMany(users);
  console.log("7 Users created");
  console.log("");
  console.log("Login Credentials:");
  console.log("SuperAdmin            → superadmin@hotel.com / admin123");
  console.log("Hotel Himalaya:");
  console.log("  Manager             → manager@hotel.com / manager123");
  console.log("  Receptionist        → reception@hotel.com / reception123");
  console.log("  Accountant          → accounts@hotel.com / accounts123");
  console.log("Hotel Summit:");
  console.log("  Manager             → summitmanager@hotel.com / summitmanager123");
  console.log("  Receptionist        → summitreception@hotel.com / summitreception123");
  console.log("  Accountant          → summitaccounts@hotel.com / summitaccounts123");
} catch (error) {
  console.error("Seed users failed:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}