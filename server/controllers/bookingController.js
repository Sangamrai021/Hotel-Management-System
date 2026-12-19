import mongoose from "mongoose";
import Booking from "../models/Booking.js";
import Room from "../models/Room.js";
import Guest from "../models/Guest.js";
import Invoice from "../models/Invoice.js";
import Payment from "../models/Payment.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { DEFAULT_PAGE, PAGE_SIZE } from "../config/constants.js";
import { resolveHotelId } from "../utils/scope.js";

const getTodayDateString = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const parseBookingDates = (checkIn, checkOut) => {
  const checkInDate = new Date(checkIn);
  const checkOutDate = new Date(checkOut);
  if (Number.isNaN(checkInDate.getTime()) || Number.isNaN(checkOutDate.getTime())) {
    return { error: "Invalid check-in or check-out date" };
  }

  const todayStr = getTodayDateString();
  const checkInStr = typeof checkIn === "string" && /^\d{4}-\d{2}-\d{2}/.test(checkIn)
    ? checkIn.slice(0, 10)
    : checkInDate.toISOString().slice(0, 10);

  if (checkInStr < todayStr) {
    return { error: "Check-in date cannot be in the past" };
  }

  if (checkOutDate <= checkInDate) {
    return { error: "Check-out date must be after check-in date" };
  }

  return { checkInDate, checkOutDate };
};

const isRoomAvailable = async (roomId, checkIn, checkOut, { session = null, excludeBookingId = null } = {}) => {
  const query = {
    room: roomId,
    status: { $in: ["Booked", "CheckedIn"] },
    checkIn: { $lt: checkOut },
    checkOut: { $gt: checkIn },
  };
  if (excludeBookingId) query._id = { $ne: excludeBookingId };

  const findQuery = Booking.findOne(query);
  if (session) findQuery.session(session);

  const conflict = await findQuery;
  return !conflict;
};

export const createBooking = asyncHandler(async (req, res) => {
  const { guest, room, checkIn, checkOut } = req.body;

  if (!guest || !mongoose.Types.ObjectId.isValid(guest))
    return res.status(400).json({ message: "guest is required and must be a valid ID" });
  if (!room || !mongoose.Types.ObjectId.isValid(room))
    return res.status(400).json({ message: "room is required and must be a valid ID" });

  const guestDoc = await Guest.findById(guest);
  if (!guestDoc) return res.status(404).json({ message: "Guest not found" });

  const roomDoc = await Room.findById(room);
  if (!roomDoc) return res.status(404).json({ message: "Room not found" });

  let hotelId;
  if (req.user.role === "SuperAdmin") {
    if (guestDoc.hotel.toString() !== roomDoc.hotel.toString())
      return res.status(400).json({ message: "Guest and room must belong to the same hotel" });
    hotelId = roomDoc.hotel;
  } else {
    hotelId = req.user.hotel;
    if (!hotelId)
      return res.status(400).json({ message: "No hotel assigned to your account" });
    if (guestDoc.hotel.toString() !== hotelId.toString())
      return res.status(400).json({ message: "Guest does not belong to your hotel" });
    if (roomDoc.hotel.toString() !== hotelId.toString())
      return res.status(400).json({ message: "Room does not belong to your hotel" });
  }

  const { checkInDate, checkOutDate, error: dateError } = parseBookingDates(checkIn, checkOut);
  if (dateError)
    return res.status(400).json({ message: dateError });

  const session = await Booking.startSession();
  try {
    const populated = await session.withTransaction(async () => {
      // Touch the room document so concurrent creates on the same room conflict
      await Room.updateOne(
        { _id: room },
        { $inc: { bookingVersion: 1 } },
        { session, strict: false }
      );

      const available = await isRoomAvailable(room, checkInDate, checkOutDate, { session });
      if (!available) {
        const conflictError = new Error("Room is not available for the selected dates");
        conflictError.statusCode = 409;
        throw conflictError;
      }

      const [booking] = await Booking.create(
        [
          {
            hotel: hotelId,
            guest,
            room,
            checkIn: checkInDate,
            checkOut: checkOutDate,
            pricePerNight: roomDoc.pricePerNight,
            status: "Booked",
          },
        ],
        { session }
      );

      return Booking.findById(booking._id)
        .populate("guest", "name email phone")
        .populate("room", "roomNumber roomType pricePerNight")
        .populate("hotel", "name city")
        .session(session);
    });

    res.status(201).json(populated);
  } finally {
    await session.endSession();
  }
});

export const getAllBookings = asyncHandler(async (req, res) => {
  const { status, page = DEFAULT_PAGE, limit = PAGE_SIZE } = req.query;

  const hotelId = resolveHotelId(req);

  const filter = {};
  if (hotelId) filter.hotel = hotelId;
  if (status) filter.status = status;

  const total = await Booking.countDocuments(filter);
  const totalPages = Math.ceil(total / limit);
  const bookings = await Booking.find(filter)
    .populate("guest", "name email phone")
    .populate("room", "roomNumber roomType pricePerNight")
    .populate("hotel", "name city")
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(Number(limit));

  res.json({ bookings, total, totalPages, currentPage: Number(page) });
});

export const getBookingById = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id)
    .populate("guest", "name email phone address idProof idNumber")
    .populate("room", "roomNumber roomType pricePerNight")
    .populate("hotel", "name city");

  if (!booking) return res.status(404).json({ message: "Booking not found" });

  if (req.user.role !== "SuperAdmin" &&
    booking.hotel._id.toString() !== req.user.hotel.toString())
    return res.status(403).json({ message: "Access denied" });

  res.json(booking);
});

export const updateBookingStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const validTransitions = {
    Booked: ["CheckedIn", "Cancelled"],
    CheckedIn: ["CheckedOut"],
    CheckedOut: [],
    Cancelled: [],
  };

  const booking = await Booking.findById(req.params.id);
  if (!booking) return res.status(404).json({ message: "Booking not found" });

  if (req.user.role !== "SuperAdmin" &&
    booking.hotel.toString() !== req.user.hotel.toString())
    return res.status(403).json({ message: "Access denied" });

  const allowed = validTransitions[booking.status];
  if (!allowed.includes(status))
    return res.status(400).json({
      message: `Cannot change status from ${booking.status} to ${status}`,
    });

  if (status === "Cancelled") {
    const hasPaidInvoice = await Invoice.exists({
      booking: booking._id,
      paymentStatus: "Paid",
    });
    const hasPayment = await Payment.exists({ booking: booking._id, status: "Paid" });
    if (hasPaidInvoice || hasPayment)
      return res.status(400).json({ message: "Cannot cancel a booking with a paid invoice or payment" });
  }

  booking.status = status;
  await booking.save();

  const room = await Room.findById(booking.room);
  if (room) {
    if (status === "CheckedIn") {
      room.status = "Occupied";
    } else if (status === "CheckedOut" || status === "Cancelled") {
      const hasCheckedIn = await Booking.exists({
        room: booking.room,
        status: "CheckedIn",
        _id: { $ne: booking._id },
      });
      room.status = hasCheckedIn ? "Occupied" : "Available";
    }
    await room.save();
  }

  res.json({ message: `Booking status updated to ${status}`, booking });
});

export const deleteBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) return res.status(404).json({ message: "Booking not found" });

  if (req.user.role !== "SuperAdmin" &&
    booking.hotel.toString() !== req.user.hotel.toString())
    return res.status(403).json({ message: "Access denied" });

  if (booking.status === "CheckedIn")
    return res.status(400).json({ message: "Cannot delete an active check-in" });

  const hasInvoice = await Invoice.exists({ booking: booking._id });
  if (hasInvoice)
    return res.status(400).json({ message: "Cannot delete booking with an existing invoice" });

  const hasPayment = await Payment.exists({ booking: booking._id });
  if (hasPayment)
    return res.status(400).json({ message: "Cannot delete booking with an existing payment" });

  await booking.deleteOne();

  const room = await Room.findById(booking.room);
  if (room) {
    const hasCheckedIn = await Booking.exists({
      room: booking.room,
      status: "CheckedIn",
    });
    room.status = hasCheckedIn ? "Occupied" : "Available";
    await room.save();
  }

  res.json({ message: "Booking deleted successfully" });
});

export const checkRoomAvailability = asyncHandler(async (req, res) => {
  const { roomId, checkIn, checkOut } = req.query;
  if (!roomId || !checkIn || !checkOut)
    return res.status(400).json({ message: "roomId, checkIn and checkOut are required" });

  if (!mongoose.Types.ObjectId.isValid(roomId))
    return res.status(400).json({ message: "Invalid roomId" });

  const roomDoc = await Room.findById(roomId);
  if (!roomDoc)
    return res.status(404).json({ message: "Room not found" });

  if (req.user.role !== "SuperAdmin") {
    if (!req.user.hotel)
      return res.status(400).json({ message: "No hotel assigned to your account" });
    if (roomDoc.hotel.toString() !== req.user.hotel.toString())
      return res.status(403).json({ message: "Access denied" });
  }

  const { checkInDate, checkOutDate, error: dateError } = parseBookingDates(checkIn, checkOut);
  if (dateError)
    return res.status(400).json({ message: dateError });

  const available = await isRoomAvailable(roomId, checkInDate, checkOutDate);
  res.json({ available });
});
