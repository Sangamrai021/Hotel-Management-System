import mongoose from "mongoose";
import Guest from "../models/Guest.js";
import Booking from "../models/Booking.js";
import Invoice from "../models/Invoice.js";
import Hotel from "../models/Hotel.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { DEFAULT_PAGE, PAGE_SIZE } from "../config/constants.js";
import { resolveHotelId } from "../utils/scope.js";

export const createGuest = asyncHandler(async (req, res) => {
  const { name, email, phone, address, idProof, idNumber } = req.body;

  let hotelId;
  if (req.user.role === "SuperAdmin") {
    hotelId = req.body.hotelId;
    if (!hotelId || !mongoose.Types.ObjectId.isValid(hotelId))
      return res.status(400).json({ message: "hotelId is required and must be a valid ID" });
    const hotelExists = await Hotel.exists({ _id: hotelId });
    if (!hotelExists) return res.status(400).json({ message: "Hotel not found" });
  } else {
    hotelId = req.user.hotel;
  }
  if (!hotelId)
    return res.status(400).json({ message: "No hotel assigned to your account" });

  if (!/^[a-zA-Z\s]+$/.test(name))
    return res.status(400).json({ message: "Name can only contain letters and spaces" });

  if (!/^[^\s@]+@[^\s@]{4,}\.[^\s@]{2,}$/.test(email))
    return res.status(400).json({ message: "Please enter a valid email address" });

  if (!/^(97|98)[0-9]{8}$/.test(phone))
    return res.status(400).json({ message: "Phone number must start with 97 or 98 and be exactly 10 digits" });

  if (!/^[0-9]+$/.test(idNumber))
    return res.status(400).json({ message: "ID number must contain numbers only" });

  // Email unique within same hotel
  const exists = await Guest.findOne({ email, hotel: hotelId });
  if (exists)
    return res.status(400).json({ message: "Guest with this email already exists in your hotel" });

  const guest = await Guest.create({
    hotel: hotelId,
    name,
    email,
    phone,
    address,
    idProof,
    idNumber,
  });

  res.status(201).json(guest);
});

export const getAllGuests = asyncHandler(async (req, res) => {
  const { search, page = DEFAULT_PAGE, limit = PAGE_SIZE } = req.query;

  const hotelId = resolveHotelId(req);

  const filter = {};
  if (hotelId) filter.hotel = hotelId;

  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: "i" } },
      { email: { $regex: search, $options: "i" } },
      { phone: { $regex: search, $options: "i" } },
    ];
  }

  const total = await Guest.countDocuments(filter);
  const totalPages = Math.ceil(total / limit);
  const guests = await Guest.find(filter)
    .populate("hotel", "name city")
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(Number(limit));

  res.json({ guests, total, totalPages, currentPage: Number(page) });
});

export const getGuestById = asyncHandler(async (req, res) => {
  const guest = await Guest.findById(req.params.id).populate("hotel", "name city");
  if (!guest) return res.status(404).json({ message: "Guest not found" });

  if (req.user.role !== "SuperAdmin" &&
    guest.hotel._id.toString() !== req.user.hotel.toString())
    return res.status(403).json({ message: "Access denied" });

  res.json(guest);
});

export const updateGuest = asyncHandler(async (req, res) => {
  const guest = await Guest.findById(req.params.id);
  if (!guest) return res.status(404).json({ message: "Guest not found" });

  if (req.user.role !== "SuperAdmin" &&
    guest.hotel.toString() !== req.user.hotel.toString())
    return res.status(403).json({ message: "Access denied" });

  const { name, email, phone, address, idProof, idNumber } = req.body;

  if (name && !/^[a-zA-Z\s]+$/.test(name))
    return res.status(400).json({ message: "Name can only contain letters and spaces" });

  if (email && !/^[^\s@]+@[^\s@]{4,}\.[^\s@]{2,}$/.test(email))
    return res.status(400).json({ message: "Please enter a valid email address" });

  if (phone && !/^(97|98)[0-9]{8}$/.test(phone))
    return res.status(400).json({ message: "Phone must start with 97 or 98 and be 10 digits" });

  if (idNumber && !/^[0-9]+$/.test(idNumber))
    return res.status(400).json({ message: "ID number must contain numbers only" });

  if (email && email !== guest.email) {
    const exists = await Guest.findOne({ email, hotel: guest.hotel });
    if (exists)
      return res.status(400).json({ message: "Email already in use by another guest" });
  }

  const updates = {};
  if (name !== undefined) updates.name = name;
  if (email !== undefined) updates.email = email;
  if (phone !== undefined) updates.phone = phone;
  if (address !== undefined) updates.address = address;
  if (idProof !== undefined) updates.idProof = idProof;
  if (idNumber !== undefined) updates.idNumber = idNumber;

  const updated = await Guest.findByIdAndUpdate(
    req.params.id,
    updates,
    { new: true, runValidators: true }
  ).populate("hotel", "name city");

  res.json(updated);
});

export const deleteGuest = asyncHandler(async (req, res) => {
  const guest = await Guest.findById(req.params.id);
  if (!guest) return res.status(404).json({ message: "Guest not found" });

  if (req.user.role !== "SuperAdmin" &&
    guest.hotel.toString() !== req.user.hotel.toString())
    return res.status(403).json({ message: "Access denied" });

  const hasBooking = await Booking.exists({ guest: guest._id });
  const hasInvoice = await Invoice.exists({ guest: guest._id });
  if (hasBooking || hasInvoice)
    return res.status(400).json({ message: "Cannot delete guest with existing bookings or invoices" });

  await guest.deleteOne();
  res.json({ message: "Guest deleted successfully" });
});

export const getGuestBookingHistory = asyncHandler(async (req, res) => {
  const guest = await Guest.findById(req.params.id);
  if (!guest) return res.status(404).json({ message: "Guest not found" });

  if (req.user.role !== "SuperAdmin" &&
    guest.hotel.toString() !== req.user.hotel.toString())
    return res.status(403).json({ message: "Access denied" });

  const bookings = await Booking.find({ guest: req.params.id })
    .populate("room", "roomNumber roomType pricePerNight")
    .sort({ createdAt: -1 });

  res.json({ guest, bookings });
});
