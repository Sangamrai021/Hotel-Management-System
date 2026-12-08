import User from "../models/User.js";
import bcrypt from "bcryptjs";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { BCRYPT_ROUNDS, DEFAULT_PAGE, PAGE_SIZE, PASSWORD_MIN_LENGTH } from "../config/constants.js";

export const createUser = asyncHandler(async (req, res) => {
  const { name, email, password, role, hotel, phone } = req.body;

  if (!name || !email || !password || !role)
    return res.status(400).json({ message: "Name, email, password and role are required" });

  if (role !== "SuperAdmin" && !hotel)
    return res.status(400).json({ message: "Hotel assignment is required for this role" });

  const exists = await User.findOne({ email });
  if (exists)
    return res.status(400).json({ message: "User with this email already exists" });

  if (password.length < PASSWORD_MIN_LENGTH)
    return res.status(400).json({ message: "Password must be at least 8 characters" });

  const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);

  const user = await User.create({
    name,
    email,
    password: hashedPassword,
    role,
    hotel: role === "SuperAdmin" ? null : hotel,
    phone: phone || "",
    isActive: true,
  });

  const populated = await User.findById(user._id)
    .select("-password")
    .populate("hotel", "name city");

  res.status(201).json(populated);
});

export const getAllUsers = asyncHandler(async (req, res) => {
  const { search, role, hotel, page = DEFAULT_PAGE, limit = PAGE_SIZE } = req.query;
  const filter = {};

  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: "i" } },
      { email: { $regex: search, $options: "i" } },
    ];
  }
  if (role) filter.role = role;
  if (hotel) filter.hotel = hotel;

  const total = await User.countDocuments(filter);
  const totalPages = Math.ceil(total / limit);
  const users = await User.find(filter)
    .select("-password")
    .populate("hotel", "name city")
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(Number(limit));

  res.json({ users, total, totalPages, currentPage: Number(page) });
});

export const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id)
    .select("-password")
    .populate("hotel", "name city");
  if (!user) return res.status(404).json({ message: "User not found" });
  res.json(user);
});

export const updateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ message: "User not found" });

  const { name, email, password, role, hotel, phone, isActive } = req.body;

  if (user.role === "SuperAdmin" && role && role !== "SuperAdmin")
    return res.status(403).json({ message: "Cannot change role of a Super Admin" });

  if (user.role === "SuperAdmin" && isActive === false)
    return res.status(403).json({ message: "Super Admin accounts cannot be deactivated" });

  if (email && email !== user.email) {
    const exists = await User.findOne({ email });
    if (exists)
      return res.status(400).json({ message: "Email already in use by another user" });
  }

  const finalRole = role ?? user.role;
  const finalHotel = finalRole === "SuperAdmin" ? null : (hotel !== undefined ? hotel : user.hotel);
  if (finalRole !== "SuperAdmin" && !finalHotel)
    return res.status(400).json({ message: "Hotel assignment is required for this role" });

  const updates = {};
  if (name !== undefined) updates.name = name;
  if (email !== undefined) updates.email = email;
  if (role !== undefined) updates.role = role;
  if (phone !== undefined) updates.phone = phone;
  if (isActive !== undefined) updates.isActive = isActive;
  updates.hotel = finalHotel;

  // Hash new password if provided
  if (password) {
    if (password.length < PASSWORD_MIN_LENGTH)
      return res.status(400).json({ message: "Password must be at least 8 characters" });
    updates.password = await bcrypt.hash(password, BCRYPT_ROUNDS);
  }

  const updated = await User.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  })
    .select("-password")
    .populate("hotel", "name city");

  res.json(updated);
});

export const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ message: "User not found" });

  if (user._id.toString() === req.user._id.toString())
    return res.status(400).json({ message: "You cannot delete your own account" });

  if (user.role === "SuperAdmin")
    return res.status(403).json({ message: "Super Admin accounts cannot be deleted" });

  await user.deleteOne();
  res.json({ message: "User deleted successfully" });
});

export const toggleUserStatus = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ message: "User not found" });

  if (user._id.toString() === req.user._id.toString())
    return res.status(400).json({ message: "You cannot deactivate your own account" });

  if (user.role === "SuperAdmin")
    return res.status(403).json({ message: "Super Admin accounts cannot be deactivated" });

  user.isActive = !user.isActive;
  await user.save();

  res.json({
    message: `User ${user.isActive ? "activated" : "deactivated"} successfully`,
    isActive: user.isActive,
  });
});
