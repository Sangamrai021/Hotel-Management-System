import Invoice from "../models/Invoice.js";
import Booking from "../models/Booking.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { DEFAULT_PAGE, PAGE_SIZE } from "../config/constants.js";
import { nextInvoiceNumber } from "../utils/invoiceNumber.js";
import { resolveHotelId } from "../utils/scope.js";

export const generateInvoice = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.bookingId)
    .populate("guest")
    .populate("room");

  if (!booking) return res.status(404).json({ message: "Booking not found" });

  if (req.user.role !== "SuperAdmin" &&
    booking.hotel.toString() !== req.user.hotel.toString())
    return res.status(403).json({ message: "Access denied" });

  if (!booking.guest || !booking.room)
    return res.status(400).json({ message: "Booking references a missing guest or room" });

  const existing = await Invoice.findOne({ booking: booking._id });
  if (existing)
    return res.status(400).json({
      message: "Invoice already generated for this booking",
      invoice: existing,
    });

  if (booking.status === "Cancelled")
    return res.status(400).json({ message: "Cannot generate invoice for a cancelled booking" });

  const invoiceDate = new Date();
  const invoiceNumber = await nextInvoiceNumber(booking.hotel, invoiceDate);

  const invoice = await Invoice.create({
    hotel: booking.hotel,
    invoiceNumber,
    booking: booking._id,
    guest: booking.guest._id,
    room: booking.room._id,
    guestName: booking.guest.name,
    roomNumber: booking.room.roomNumber,
    roomType: booking.room.roomType,
    checkIn: booking.checkIn,
    checkOut: booking.checkOut,
    days: booking.days,
    pricePerNight: booking.pricePerNight,
    totalAmount: booking.totalAmount,
    invoiceDate,
    paymentStatus: "Pending",
  });

  res.status(201).json(invoice);
});

export const getInvoiceByBooking = asyncHandler(async (req, res) => {
  const invoice = await Invoice.findOne({ booking: req.params.bookingId })
    .populate("hotel", "name city address phone email");
  if (!invoice) return res.status(404).json({ message: "Invoice not found" });

  if (req.user.role !== "SuperAdmin" &&
    invoice.hotel._id.toString() !== req.user.hotel.toString())
    return res.status(403).json({ message: "Access denied" });

  res.json(invoice);
});

export const getAllInvoices = asyncHandler(async (req, res) => {
  const { paymentStatus, search, page = DEFAULT_PAGE, limit = PAGE_SIZE } = req.query;

  const hotelId = resolveHotelId(req);

  const filter = {};
  if (hotelId) filter.hotel = hotelId;
  if (paymentStatus) filter.paymentStatus = paymentStatus;
  if (search && search.trim()) {
    const q = search.trim();
    filter.$or = [
      { guestName: { $regex: q, $options: "i" } },
      { roomNumber: { $regex: q, $options: "i" } },
      { invoiceNumber: { $regex: q, $options: "i" } },
    ];
  }

  const total = await Invoice.countDocuments(filter);
  const totalPages = Math.ceil(total / limit);
  const invoices = await Invoice.find(filter)
    .populate("guest", "name email")
    .populate("room", "roomNumber roomType")
    .populate("hotel", "name city")
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(Number(limit));

  res.json({ invoices, total, totalPages, currentPage: Number(page) });
});
