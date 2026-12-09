import mongoose from "mongoose";
import Payment from "../models/Payment.js";
import Invoice from "../models/Invoice.js";
import Booking from "../models/Booking.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { DEFAULT_PAGE, PAGE_SIZE } from "../config/constants.js";

export const collectPayment = asyncHandler(async (req, res) => {
  const { invoiceId, method, transactionId } = req.body;

  // Validate method
  if (!["Cash", "Khalti", "eSewa"].includes(method))
    return res.status(400).json({ message: "Payment method must be Cash, Khalti or eSewa" });

  // Khalti and eSewa require transaction ID
  if (method !== "Cash" && !transactionId)
    return res.status(400).json({ message: "Transaction ID is required for digital payments" });

  const invoice = await Invoice.findById(invoiceId);
  if (!invoice)
    return res.status(404).json({ message: "Invoice not found" });

  // Check hotel access
  if (req.user.role !== "SuperAdmin" &&
    invoice.hotel.toString() !== req.user.hotel.toString())
    return res.status(403).json({ message: "Access denied" });

  // Check if already paid
  if (invoice.paymentStatus === "Paid")
    return res.status(409).json({ message: "Invoice is already paid" });

  // Get booking
  const booking = await Booking.findById(invoice.booking);
  if (!booking)
    return res.status(404).json({ message: "Booking not found" });

  if (booking.status === "Cancelled")
    return res.status(400).json({ message: "Cannot collect payment for a cancelled booking" });

  const previousStatus = invoice.paymentStatus;

  // Atomically claim the invoice so only one collection can succeed
  const claimed = await Invoice.findOneAndUpdate(
    { _id: invoiceId, paymentStatus: { $ne: "Paid" } },
    {
      $set: {
        paymentStatus: "Paid",
        paymentMethod: method,
        transactionId: transactionId || null,
        paidAt: new Date(),
        collectedBy: req.user._id,
      },
    },
    { new: true }
  );

  if (!claimed)
    return res.status(409).json({ message: "Invoice is already paid" });

  let payment;
  try {
    payment = await Payment.create({
      invoice: claimed._id,
      booking: claimed.booking,
      hotel: claimed.hotel,
      amount: claimed.totalAmount,
      method,
      status: "Paid",
      transactionId: transactionId || null,
      collectedBy: req.user._id,
      paidAt: new Date(),
    });
  } catch (error) {
    // Never leave an invoice marked Paid when the payment record failed
    await Invoice.updateOne(
      { _id: claimed._id },
      {
        $set: {
          paymentStatus: previousStatus,
          paymentMethod: null,
          transactionId: null,
          paidAt: null,
          collectedBy: null,
        },
      }
    );

    if (error.code === 11000) {
      const duplicateField = error.keyPattern ? Object.keys(error.keyPattern)[0] : null;
      return res.status(409).json({
        message:
          duplicateField === "invoice"
            ? "Payment has already been collected for this invoice"
            : "Transaction ID has already been used",
      });
    }
    throw error;
  }

  const populated = await Payment.findById(payment._id)
    .populate("invoice", "guestName roomNumber totalAmount")
    .populate("collectedBy", "name role");

  res.status(201).json({
    message: "Payment collected successfully",
    payment: populated,
  });
});

export const getAllPayments = asyncHandler(async (req, res) => {
  const { method, status, page = DEFAULT_PAGE, limit = PAGE_SIZE } = req.query;

  const hotelId = req.user.role === "SuperAdmin"
    ? (req.query.hotelId || null)
    : req.user.hotel;

  if (req.user.role === "SuperAdmin" && hotelId && !mongoose.Types.ObjectId.isValid(hotelId))
    return res.status(400).json({ message: "Invalid hotelId" });

  const filter = {};
  if (hotelId) filter.hotel = hotelId;
  if (method) filter.method = method;
  if (status) filter.status = status;

  const total = await Payment.countDocuments(filter);
  const totalPages = Math.ceil(total / limit);
  const payments = await Payment.find(filter)
    .populate("invoice", "guestName roomNumber totalAmount invoiceDate")
    .populate("booking", "checkIn checkOut status")
    .populate("collectedBy", "name role")
    .populate("hotel", "name city")
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(Number(limit));

  res.json({ payments, total, totalPages, currentPage: Number(page) });
});

export const getPaymentById = asyncHandler(async (req, res) => {
  const payment = await Payment.findById(req.params.id)
    .populate("invoice", "guestName roomNumber totalAmount invoiceDate paymentStatus")
    .populate("booking", "checkIn checkOut status days")
    .populate("collectedBy", "name role")
    .populate("hotel", "name city address phone email");

  if (!payment)
    return res.status(404).json({ message: "Payment not found" });

  if (req.user.role !== "SuperAdmin" &&
    payment.hotel._id.toString() !== req.user.hotel.toString())
    return res.status(403).json({ message: "Access denied" });

  res.json(payment);
});

export const getPaymentSummary = asyncHandler(async (req, res) => {
  const hotelId = req.user.role === "SuperAdmin"
    ? (req.query.hotelId || null)
    : req.user.hotel;

  if (req.user.role === "SuperAdmin" && hotelId && !mongoose.Types.ObjectId.isValid(hotelId))
    return res.status(400).json({ message: "Invalid hotelId" });

  const hotelObjectId = hotelId && mongoose.Types.ObjectId.isValid(hotelId)
    ? new mongoose.Types.ObjectId(hotelId)
    : null;
  const filter = hotelObjectId ? { hotel: hotelObjectId } : {};

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);

  // Total revenue this month
  const monthlyRevenue = await Payment.aggregate([
    { $match: { ...filter, status: "Paid", paidAt: { $gte: monthStart } } },
    { $group: { _id: null, total: { $sum: "$amount" } } },
  ]);

  // Today's collections
  const todayRevenue = await Payment.aggregate([
    { $match: { ...filter, status: "Paid", paidAt: { $gte: todayStart, $lte: todayEnd } } },
    { $group: { _id: null, total: { $sum: "$amount" } } },
  ]);

  // Payment method breakdown
  const methodBreakdown = await Payment.aggregate([
    { $match: { ...filter, status: "Paid", paidAt: { $gte: monthStart } } },
    { $group: { _id: "$method", total: { $sum: "$amount" }, count: { $sum: 1 } } },
  ]);

  // Pending invoices
  const pendingInvoices = await Invoice.countDocuments({
    ...filter,
    paymentStatus: "Pending",
  });

  const pendingAmount = await Invoice.aggregate([
    { $match: { ...filter, paymentStatus: "Pending" } },
    { $group: { _id: null, total: { $sum: "$totalAmount" } } },
  ]);

  // Today's payment count
  const todayPaymentCount = await Payment.countDocuments({
    ...filter,
    paidAt: { $gte: todayStart, $lte: todayEnd },
  });

  res.json({
    revenueThisMonth: monthlyRevenue[0]?.total || 0,
    revenueToday: todayRevenue[0]?.total || 0,
    todayPaymentCount,
    methodBreakdown,
    pendingInvoices,
    pendingAmount: pendingAmount[0]?.total || 0,
  });
});
