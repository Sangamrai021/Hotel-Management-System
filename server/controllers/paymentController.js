import mongoose from "mongoose";
import Payment from "../models/Payment.js";
import Invoice from "../models/Invoice.js";
import Booking from "../models/Booking.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { DEFAULT_PAGE, PAGE_SIZE } from "../config/constants.js";
import { resolveHotelId } from "../utils/scope.js";

const normalizeTransactionId = (value) => {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  return trimmed ? trimmed : null;
};

export const collectPayment = asyncHandler(async (req, res) => {
  const { invoiceId, method } = req.body;
  const transactionId = normalizeTransactionId(req.body.transactionId);

  if (!invoiceId || !mongoose.Types.ObjectId.isValid(invoiceId))
    return res.status(400).json({ message: "invoiceId is required and must be a valid ID" });

  if (!["Cash", "Barcode"].includes(method))
    return res.status(400).json({ message: "Payment method must be Cash or Barcode" });

  if (method === "Barcode" && !transactionId)
    return res.status(400).json({ message: "Transaction ID is required for Barcode payments" });

  if (transactionId && transactionId.length > 100)
    return res.status(400).json({ message: "Transaction ID must be 100 characters or less" });

  const invoice = await Invoice.findById(invoiceId);
  if (!invoice)
    return res.status(404).json({ message: "Invoice not found" });

  if (req.user.role !== "SuperAdmin" &&
    invoice.hotel.toString() !== req.user.hotel.toString())
    return res.status(403).json({ message: "Access denied" });

  if (invoice.paymentStatus === "Paid")
    return res.status(409).json({ message: "Invoice is already paid" });

  const existingPayment = await Payment.findOne({ invoice: invoice._id });
  if (existingPayment) {
    if (existingPayment.status === "Pending")
      return res.status(409).json({ message: "Payment is pending verification for this invoice" });
    return res.status(409).json({ message: "Payment has already been collected for this invoice" });
  }

  const booking = await Booking.findById(invoice.booking);
  if (!booking)
    return res.status(404).json({ message: "Booking not found" });

  if (booking.status === "Cancelled")
    return res.status(400).json({ message: "Cannot collect payment for a cancelled booking" });

  if (method === "Cash") {
    const previousStatus = invoice.paymentStatus;

    const claimed = await Invoice.findOneAndUpdate(
      { _id: invoiceId, paymentStatus: { $ne: "Paid" } },
      {
        $set: {
          paymentStatus: "Paid",
          paymentMethod: "Cash",
          transactionId: null,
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
        method: "Cash",
        status: "Paid",
        transactionId: null,
        collectedBy: req.user._id,
        paidAt: new Date(),
      });
    } catch (error) {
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

    return res.status(201).json({
      message: "Payment collected successfully",
      payment: populated,
    });
  }

  // Barcode: create a pending payment awaiting verification
  let payment;
  try {
    payment = await Payment.create({
      invoice: invoice._id,
      booking: invoice.booking,
      hotel: invoice.hotel,
      amount: invoice.totalAmount,
      method: "Barcode",
      status: "Pending",
      transactionId,
      collectedBy: req.user._id,
      paidAt: null,
    });
  } catch (error) {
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

  await Invoice.updateOne(
    { _id: invoice._id, paymentStatus: { $ne: "Paid" } },
    {
      $set: {
        paymentMethod: "Barcode",
        transactionId,
        collectedBy: req.user._id,
      },
    }
  );

  const populated = await Payment.findById(payment._id)
    .populate("invoice", "guestName roomNumber totalAmount")
    .populate("collectedBy", "name role");

  res.status(201).json({
    message: "Barcode payment submitted and pending verification",
    payment: populated,
  });
});

export const verifyPayment = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id))
    return res.status(400).json({ message: "Invalid payment ID" });

  const payment = await Payment.findById(id);
  if (!payment)
    return res.status(404).json({ message: "Payment not found" });

  if (req.user.role !== "SuperAdmin" &&
    payment.hotel.toString() !== req.user.hotel.toString())
    return res.status(403).json({ message: "Access denied" });

  if (payment.status === "Paid")
    return res.status(409).json({ message: "Payment is already verified" });

  if (payment.method !== "Barcode")
    return res.status(400).json({ message: "Only Barcode payments require verification" });

  const invoice = await Invoice.findById(payment.invoice);
  if (!invoice)
    return res.status(404).json({ message: "Invoice not found" });

  const paidAt = new Date();
  const claimedInvoice = await Invoice.findOneAndUpdate(
    { _id: invoice._id, paymentStatus: { $ne: "Paid" } },
    {
      $set: {
        paymentStatus: "Paid",
        paymentMethod: "Barcode",
        transactionId: payment.transactionId || null,
        paidAt,
        collectedBy: payment.collectedBy,
      },
    },
    { new: true }
  );

  if (!claimedInvoice) {
    const existing = await Invoice.findById(invoice._id);
    if (existing?.paymentStatus === "Paid" && payment.status === "Pending") {
      await Payment.updateOne({ _id: payment._id, status: "Pending" }, { $set: { status: "Paid", paidAt: existing.paidAt || paidAt } });
    }
    return res.status(409).json({ message: "Invoice is already paid" });
  }

  const verifiedPayment = await Payment.findOneAndUpdate(
    { _id: payment._id, status: "Pending" },
    { $set: { status: "Paid", paidAt } },
    { new: true }
  );

  if (!verifiedPayment) {
    await Invoice.updateOne(
      { _id: claimedInvoice._id },
      { $set: { paymentStatus: "Pending", paidAt: null } }
    );
    return res.status(409).json({ message: "Payment is already verified" });
  }

  const populated = await Payment.findById(verifiedPayment._id)
    .populate("invoice", "guestName roomNumber totalAmount")
    .populate("collectedBy", "name role");

  res.json({ message: "Payment verified successfully", payment: populated });
});

export const verifyPaymentByInvoice = asyncHandler(async (req, res) => {
  const { invoiceId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(invoiceId))
    return res.status(400).json({ message: "Invalid invoice ID" });

  const payment = await Payment.findOne({ invoice: invoiceId });
  if (!payment)
    return res.status(404).json({ message: "Payment not found for this invoice" });

  req.params.id = payment._id.toString();
  return verifyPayment(req, res);
});

export const getAllPayments = asyncHandler(async (req, res) => {
  const { method, status, page = DEFAULT_PAGE, limit = PAGE_SIZE } = req.query;

  const hotelId = resolveHotelId(req);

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
  const hotelId = resolveHotelId(req);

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

  const monthlyRevenue = await Payment.aggregate([
    { $match: { ...filter, status: "Paid", paidAt: { $gte: monthStart } } },
    { $group: { _id: null, total: { $sum: "$amount" } } },
  ]);

  const todayRevenue = await Payment.aggregate([
    { $match: { ...filter, status: "Paid", paidAt: { $gte: todayStart, $lte: todayEnd } } },
    { $group: { _id: null, total: { $sum: "$amount" } } },
  ]);

  const methodBreakdown = await Payment.aggregate([
    { $match: { ...filter, status: "Paid", paidAt: { $gte: monthStart } } },
    { $group: { _id: "$method", total: { $sum: "$amount" }, count: { $sum: 1 } } },
  ]);

  const pendingInvoices = await Invoice.countDocuments({
    ...filter,
    paymentStatus: "Pending",
  });

  const pendingAmount = await Invoice.aggregate([
    { $match: { ...filter, paymentStatus: "Pending" } },
    { $group: { _id: null, total: { $sum: "$totalAmount" } } },
  ]);

  const todayPaymentCount = await Payment.countDocuments({
    ...filter,
    status: "Paid",
    paidAt: { $gte: todayStart, $lte: todayEnd },
  });

  const pendingVerification = await Payment.countDocuments({
    ...filter,
    status: "Pending",
    method: "Barcode",
  });

  res.json({
    revenueThisMonth: monthlyRevenue[0]?.total || 0,
    revenueToday: todayRevenue[0]?.total || 0,
    todayPaymentCount,
    methodBreakdown,
    pendingInvoices,
    pendingAmount: pendingAmount[0]?.total || 0,
    pendingVerification,
  });
});
