import { useQuery, keepPreviousData } from "@tanstack/react-query";
import API from "../api/axios";
import { PAGE_SIZE } from "../config/constants";

export const bookingsKeys = {
    all: ["bookings"],
    list: (page, status, hotelId) => ["bookings", "list", { page, status, hotelId }],
};

export const fetchBookings = async (page, status, hotelId) => {
    const res = await API.get("/bookings", { params: { status, page, limit: PAGE_SIZE, hotelId: hotelId || undefined } });
    return res.data;
};

export const useBookings = (page, status, hotelId) => {
    return useQuery({
        queryKey: bookingsKeys.list(page, status, hotelId),
        queryFn: () => fetchBookings(page, status, hotelId),
        placeholderData: keepPreviousData,
    });
};
