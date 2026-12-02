import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { BCRYPT_ROUNDS, JWT_EXPIRES_IN, PASSWORD_MIN_LENGTH } from "../config/constants.js";

export const loginUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password)
    return res.status(400).json({ message: "Email and password are required" });

  // Find user by email
  const user = await User.findOne({ email }).populate("hotel", "name city address");
  if (!user)
    return res.status(401).json({ message: "Invalid credentials" });

  // Check if account is active
  if (!user.isActive)
    return res.status(401).json({ message: "Your account has been deactivated. Contact Super Admin." });

  // Verify password
  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch)
    return res.status(401).json({ message: "Invalid credentials" });

  // Update last login
  user.lastLogin = new Date();
  await user.save();

  // Generate token
  const token = jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );

  res.json({
    token,
    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      hotel: user.hotel,
      phone: user.phone,
    },
    message: "Login successful",
  });
});

export const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id)
    .select("-password")
    .populate("hotel", "name city address phone email");
  res.json(user);
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone } = req.body;

  if (name && !/^[a-zA-Z\s]+$/.test(name))
    return res.status(400).json({ message: "Name can only contain letters and spaces" });

  const updated = await User.findByIdAndUpdate(
    req.user._id,
    { name, phone },
    { new: true, runValidators: true }
  ).select("-password");

  res.json(updated);
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword)
    return res.status(400).json({ message: "Both current and new password are required" });

  if (newPassword.length < PASSWORD_MIN_LENGTH)
    return res.status(400).json({ message: "New password must be at least 8 characters" });

  const user = await User.findById(req.user._id);

  const isMatch = await bcrypt.compare(currentPassword, user.password);
  if (!isMatch)
    return res.status(400).json({ message: "Current password is incorrect" });

  user.password = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await user.save();

  res.json({ message: "Password changed successfully" });
});
