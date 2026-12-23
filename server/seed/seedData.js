import mongoose from "mongoose";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import connectDB from "../config/db.js";
import Hotel from "../models/Hotel.js";
import User from "../models/User.js";
import Room from "../models/Room.js";
import Guest from "../models/Guest.js";
import Booking from "../models/Booking.js";
import Invoice from "../models/Invoice.js";
import Payment from "../models/Payment.js";
import InvoiceCounter from "../models/InvoiceCounter.js";

dotenv.config();

const seed = async () => {
  try {
    await connectDB();

    console.log("Clearing existing data...");
    await Payment.deleteMany();
    await Invoice.deleteMany();
    await Booking.deleteMany();
    await Guest.deleteMany();
    await Room.deleteMany();
    await User.deleteMany({ role: { $ne: "SuperAdmin" } });
    await Hotel.deleteMany();
    await InvoiceCounter.deleteMany();

    console.log("Creating hotels...");
    const hotel1 = await Hotel.create({
      name: "Hotel Himalayan",
      address: "Thamel, Kathmandu",
      city: "Kathmandu",
      phone: "014234567",
      email: "info@hotelhimalayan.com",
      isActive: true,
    });

    const hotel2 = await Hotel.create({
      name: "Pokhara Lakeside Inn",
      address: "Lakeside, Pokhara",
      city: "Pokhara",
      phone: "061234567",
      email: "info@lakesideinn.com",
      isActive: true,
    });

    console.log("Creating users...");
    const hashed = await bcrypt.hash("password123", 10);

    await User.create([
      { name: "Super Admin", email: "superadmin@hms.com", password: hashed, role: "SuperAdmin", hotel: null, isActive: true },
      { name: "Ramesh Manager", email: "ramesh@hotelhimalayan.com", password: hashed, role: "Manager", hotel: hotel1._id, isActive: true },
      { name: "Sita Receptionist", email: "sita@hotelhimalayan.com", password: hashed, role: "Receptionist", hotel: hotel1._id, isActive: true },
      { name: "Binod Accountant", email: "binod@hotelhimalayan.com", password: hashed, role: "Accountant", hotel: hotel1._id, isActive: true },
      { name: "Anita Manager", email: "anita@lakesideinn.com", password: hashed, role: "Manager", hotel: hotel2._id, isActive: true },
    ]);

    console.log("Creating rooms...");
    const rooms1 = await Room.create([
      { hotel: hotel1._id, roomNumber: "101", roomType: "Single", price: 1500, status: "Available" },
      { hotel: hotel1._id, roomNumber: "102", roomType: "Double", price: 2500, status: "Available" },
      { hotel: hotel1._id, roomNumber: "103", roomType: "Deluxe", price: 4000, status: "Occupied" },
      { hotel: hotel1._id, roomNumber: "201", roomType: "Suite", price: 7000, status: "Available" },
      { hotel: hotel1._id, roomNumber: "202", roomType: "Single", price: 1500, status: "Maintenance" },
    ]);

    const rooms2 = await Room.create([
      { hotel: hotel2._id, roomNumber: "101", roomType: "Single", price: 1200, status: "Available" },
      { hotel: hotel2._id, roomNumber: "102", roomType: "Double", price: 2000, status: "Occupied" },
      { hotel: hotel2._id, roomNumber: "201", roomType: "Deluxe", price: 3500, status: "Available" },
    ]);

    console.log("Creating guests...");
    const guests1 = await Guest.create([
      { hotel: hotel1._id, name: "Aarav Sharma", phone: "9801234567", email: "aarav@gmail.com", address: "Kathmandu", idType: "Citizenship", idNumber: "12345-67" },
      { hotel: hotel1._id, name: "Priya Thapa", phone: "9812345678", email: "priya@gmail.com", address: "Lalitpur", idType: "Passport", idNumber: "NP1234567" },
      { hotel: hotel1._id, name: "Bikash Gurung", phone: "9823456789", address: "Pokhara", idType: "Citizenship", idNumber: "98765-43" },
    ]);

    await Guest.create([
      { hotel: hotel2._id, name: "Sunita Rai", phone: "9834567890", email: "sunita@gmail.com", address: "Pokhara", idType: "Citizenship", idNumber: "11111-22" },
      { hotel: hotel2._id, name: "Deepak Karki", phone: "9845678901", address: "Biratnagar", idType: "Driving License", idNumber: "DL-98765" },
    ]);

    console.log("Creating bookings...");
    const checkIn = new Date("2026-03-01");
    const checkOut = new Date("2026-03-04");

    const booking1 = await Booking.create({
      hotel: hotel1._id,
      guest: guests1[0]._id,
      room: rooms1[2]._id,
      checkIn,
      checkOut,
      pricePerNight: rooms1[2].price,
      status: "CheckedIn",
    });

    const booking2 = await Booking.create({
      hotel: hotel1._id,
      guest: guests1[1]._id,
      room: rooms1[0]._id,
      checkIn: new Date("2026-03-10"),
      checkOut: new Date("2026-03-12"),
      pricePerNight: rooms1[0].price,
      status: "CheckedOut",
    });

    console.log("Creating invoices...");
    const invoice1 = await Invoice.create({
      hotel: hotel1._id,
      booking: booking1._id,
      guest: guests1[0]._id,
      room: rooms1[2]._id,
      invoiceNumber: "INV-2026-00001",
      guestName: guests1[0].name,
      roomNumber: rooms1[2].roomNumber,
      roomType: rooms1[2].roomType,
      checkIn: booking1.checkIn,
      checkOut: booking1.checkOut,
      days: booking1.days,
      pricePerNight: booking1.pricePerNight,
      totalAmount: booking1.totalAmount,
      paymentStatus: "Pending",
    });

    const invoice2 = await Invoice.create({
      hotel: hotel1._id,
      booking: booking2._id,
      guest: guests1[1]._id,
      room: rooms1[0]._id,
      invoiceNumber: "INV-2026-00002",
      guestName: guests1[1].name,
      roomNumber: rooms1[0].roomNumber,
      roomType: rooms1[0].roomType,
      checkIn: booking2.checkIn,
      checkOut: booking2.checkOut,
      days: booking2.days,
      pricePerNight: booking2.pricePerNight,
      totalAmount: booking2.totalAmount,
      paymentStatus: "Paid",
      paymentMethod: "Cash",
      paidAt: new Date(),
    });

    await InvoiceCounter.create({ _id: hotel1._id.toString(), seq: 2 });

    console.log("Creating payments...");
    await Payment.create({
      invoice: invoice2._id,
      booking: booking2._id,
      hotel: hotel1._id,
      amount: invoice2.totalAmount,
      method: "Cash",
      status: "Paid",
      transactionId: null,
      collectedBy: (await User.findOne({ email: "ramesh@hotelhimalayan.com" }))._id,
      paidAt: new Date(),
    });

    // Example pending Barcode payment (awaiting verification)
    await Payment.create({
      invoice: invoice1._id,
      booking: booking1._id,
      hotel: hotel1._id,
      amount: invoice1.totalAmount,
      method: "Barcode",
      status: "Pending",
      transactionId: "TXN-BARCODE-1001",
      collectedBy: (await User.findOne({ email: "sita@hotelhimalayan.com" }))._id,
      paidAt: null,
    });
    await Invoice.updateOne({ _id: invoice1._id }, { $set: { paymentMethod: "Barcode", transactionId: "TXN-BARCODE-1001" } });

    console.log("Seed complete!");
    console.log("\nLogin credentials (all password: password123):");
    console.log("SuperAdmin:  superadmin@hms.com");
    console.log("Manager H1:  ramesh@hotelhimalayan.com");
    console.log("Reception:   sita@hotelhimalayan.com");
    console.log("Accountant:  binod@hotelhimalayan.com");
    console.log("Manager H2:  anita@lakesideinn.com");

    process.exit(0);
  } catch (error) {
    console.error("Seed failed:", error.message);
    process.exit(1);
  }
};

seed();
