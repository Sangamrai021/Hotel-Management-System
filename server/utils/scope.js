import mongoose from "mongoose";

export const resolveHotelId = (req) => {
  if (req.user.role === "SuperAdmin") {
    const hotelId = req.query?.hotelId;
    if (!hotelId) return null;
    if (!mongoose.Types.ObjectId.isValid(hotelId)) {
      const error = new Error("Invalid hotelId");
      error.statusCode = 400;
      throw error;
    }
    return hotelId;
  }

  if (!req.user.hotel) {
    const error = new Error("No hotel assigned to your account");
    error.statusCode = 403;
    throw error;
  }

  return req.user.hotel;
};
