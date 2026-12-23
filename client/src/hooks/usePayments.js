import { useQuery, keepPreviousData } from "@tanstack/react-query";
import API from "../api/axios";
import { PAGE_SIZE } from "../config/constants";

export const paymentsKeys = {
    all: ["payments"],
    list: (page, hotelId) => ["payments", "list", { page, hotelId }],
    summary: (hotelId) => ["payments", "summary", { hotelId }],
};

export const fetchPayments = async (page, hotelId) => {
    const res = await API.get("/payments", { params: { page, limit: PAGE_SIZE, hotelId: hotelId || undefined } });
    return res.data;
};

export const fetchPaymentSummary = async (hotelId) => {
    const res = await API.get("/payments/summary", { params: { hotelId: hotelId || undefined } });
    return res.data;
};

export const usePayments = (page, hotelId) => {
    return useQuery({
        queryKey: paymentsKeys.list(page, hotelId),
        queryFn: () => fetchPayments(page, hotelId),
        placeholderData: keepPreviousData,
    });
};

export const usePaymentSummary = (hotelId) => {
    return useQuery({
        queryKey: paymentsKeys.summary(hotelId),
        queryFn: () => fetchPaymentSummary(hotelId),
    });
};

export const collectPayment = async (payload) => {
    const res = await API.post("/payments/collect", payload);
    return res.data;
};

export const verifyPaymentByInvoice = async (invoiceId) => {
    const res = await API.patch(`/payments/invoice/${invoiceId}/verify`);
    return res.data;
};
