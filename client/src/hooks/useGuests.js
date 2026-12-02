import { useQuery, keepPreviousData } from "@tanstack/react-query";
import API from "../api/axios";
import { PAGE_SIZE } from "../config/constants";

export const guestsKeys = {
    all: ["guests"],
    list: (page, search, hotelId) => ["guests", "list", { page, search, hotelId }],
    detail: (id) => ["guests", "detail", id],
};

export const fetchGuests = async (page, search, hotelId) => {
    const res = await API.get("/guests", { params: { search, page, limit: PAGE_SIZE, hotelId: hotelId || undefined } });
    return res.data;
};

export const fetchGuestById = async (id) => {
    const res = await API.get(`/guests/${id}`);
    return res.data;
};

export const useGuests = (page, search, hotelId) => {
    return useQuery({
        queryKey: guestsKeys.list(page, search, hotelId),
        queryFn: () => fetchGuests(page, search, hotelId),
        placeholderData: keepPreviousData,
    });
};

export const useGuest = (id) => {
    return useQuery({
        queryKey: guestsKeys.detail(id),
        queryFn: () => fetchGuestById(id),
        enabled: !!id,
    });
};
