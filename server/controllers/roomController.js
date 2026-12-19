import mongoose from "mongoose";
import Room from "../models/Room.js";
import Booking from "../models/Booking.js";
import Invoice from "../models/Invoice.js";
import Hotel from "../models/Hotel.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { DEFAULT_PAGE, PAGE_SIZE } from "../config/constants.js";
import { resolveHotelId } from "../utils/scope.js";

export const createRoom = asyncHandler(async (req, res) => {
  const { roomNumber, roomType, pricePerNight, description } = req.body;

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

  // Validate room number format
  if (!/^(?=.*[0-9])[a-zA-Z0-9-]+$/.test(roomNumber))
    return res.status(400).json({ message: "Room number must contain at least one number" });

  // Check duplicate room number within same hotel only
  const exists = await Room.findOne({ roomNumber, hotel: hotelId });
  if (exists)
    return res.status(400).json({ message: "Room number already exists in your hotel" });

  const room = await Room.create({
    hotel: hotelId,
    roomNumber,
    roomType,
    pricePerNight,
    description,
  });

  res.status(201).json(room);
});

export const getAllRooms = asyncHandler(async (req, res) => {
  const { search, roomType, status, page = DEFAULT_PAGE, limit = PAGE_SIZE } = req.query;

  const hotelId = resolveHotelId(req);

  const filter = {};
  if (hotelId) filter.hotel = hotelId;
  if (search) filter.roomNumber = { $regex: search, $options: "i" };
  if (roomType) filter.roomType = roomType;
  if (status) filter.status = status;

  const total = await Room.countDocuments(filter);
  const totalPages = Math.ceil(total / limit);
  const rooms = await Room.find(filter)
    .populate("hotel", "name city")
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(Number(limit));

  res.json({ rooms, total, totalPages, currentPage: Number(page) });
});

export const getRoomById = asyncHandler(async (req, res) => {
  const room = await Room.findById(req.params.id).populate("hotel", "name city");
  if (!room) return res.status(404).json({ message: "Room not found" });

  // Non SuperAdmin can only see their hotel's rooms
  if (req.user.role !== "SuperAdmin" &&
    room.hotel._id.toString() !== req.user.hotel.toString())
    return res.status(403).json({ message: "Access denied" });

  res.json(room);
});

export const updateRoom = asyncHandler(async (req, res) => {
  const room = await Room.findById(req.params.id);
  if (!room) return res.status(404).json({ message: "Room not found" });

  // Check hotel ownership
  if (req.user.role !== "SuperAdmin" &&
    room.hotel.toString() !== req.user.hotel.toString())
    return res.status(403).json({ message: "Access denied" });

  const { roomNumber, roomType, pricePerNight, description } = req.body;

  if (roomNumber && !/^(?=.*[0-9])[a-zA-Z0-9-]+$/.test(roomNumber))
    return res.status(400).json({ message: "Room number must contain at least one number" });

  if (roomNumber && roomNumber !== room.roomNumber) {
    const exists = await Room.findOne({ roomNumber, hotel: room.hotel });
    if (exists)
      return res.status(400).json({ message: "Room number already exists in this hotel" });
  }

  const updates = {};
  if (roomNumber !== undefined) updates.roomNumber = roomNumber;
  if (roomType !== undefined) updates.roomType = roomType;
  if (pricePerNight !== undefined) updates.pricePerNight = pricePerNight;
  if (description !== undefined) updates.description = description;

  const updated = await Room.findByIdAndUpdate(
    req.params.id,
    updates,
    { new: true, runValidators: true }
  ).populate("hotel", "name city");

  res.json(updated);
});

export const deleteRoom = asyncHandler(async (req, res) => {
  const room = await Room.findById(req.params.id);
  if (!room) return res.status(404).json({ message: "Room not found" });

  // Check hotel ownership
  if (req.user.role !== "SuperAdmin" &&
    room.hotel.toString() !== req.user.hotel.toString())
    return res.status(403).json({ message: "Access denied" });

  if (room.status === "Occupied")
    return res.status(400).json({ message: "Cannot delete an occupied room" });

  const hasBooking = await Booking.exists({ room: room._id });
  const hasInvoice = await Invoice.exists({ room: room._id });
  if (hasBooking || hasInvoice)
    return res.status(400).json({ message: "Cannot delete room with existing bookings or invoices" });

  await room.deleteOne();
  res.json({ message: "Room deleted successfully" });
});
