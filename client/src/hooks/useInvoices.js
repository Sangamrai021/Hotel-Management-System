import { useQuery, keepPreviousData } from "@tanstack/react-query";
import API from "../api/axios";
import { PAGE_SIZE } from "../config/constants";

export const invoicesKeys = {
    all: ["invoices"],
    list: (page, search) => ["invoices", "list", { page, search }],
    byBooking: (bookingId) => ["invoices", "booking", bookingId],
};

export const fetchInvoices = async (page, search) => {
    const res = await API.get("/invoices", { params: { search, page, limit: PAGE_SIZE } });
    return res.data;
};

export const fetchInvoiceByBooking = async (bookingId) => {
    const res = await API.get(`/invoices/booking/${bookingId}`);
    return res.data;
};

export const useInvoices = (page, search) => {
    return useQuery({
        queryKey: invoicesKeys.list(page, search),
        queryFn: () => fetchInvoices(page, search),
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
