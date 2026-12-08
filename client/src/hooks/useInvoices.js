import { useQuery, keepPreviousData } from "@tanstack/react-query";
import API from "../api/axios";
import { PAGE_SIZE } from "../config/constants";

export const invoicesKeys = {
    all: ["invoices"],
    list: (page, search, hotelId) => ["invoices", "list", { page, search, hotelId }],
    byBooking: (bookingId) => ["invoices", "booking", bookingId],
};

export const fetchInvoices = async (page, search, hotelId) => {
    const res = await API.get("/invoices", { params: { search, page, limit: PAGE_SIZE, hotelId: hotelId || undefined } });
    return res.data;
};

export const fetchInvoiceByBooking = async (bookingId) => {
    try {
        const res = await API.get(`/invoices/booking/${bookingId}`);
        return res.data;
    } catch (err) {
        if (err.response?.status === 404) return null;
        throw err;
    }
};

export const useInvoices = (page, search, hotelId) => {
    return useQuery({
        queryKey: invoicesKeys.list(page, search, hotelId),
        queryFn: () => fetchInvoices(page, search, hotelId),
        placeholderData: keepPreviousData,
    });
};

export const useInvoiceByBooking = (bookingId) => {
    return useQuery({
        queryKey: invoicesKeys.byBooking(bookingId),
        queryFn: () => fetchInvoiceByBooking(bookingId),
        enabled: !!bookingId,
    });
};
