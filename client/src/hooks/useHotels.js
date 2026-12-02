import { useQuery, keepPreviousData } from "@tanstack/react-query";
import API from "../api/axios";
import { ALL_HOTELS_LIMIT, PAGE_SIZE, STALE_TIME_5M } from "../config/constants";

export const hotelsKeys = {
    all: ["hotels"],
    list: (page, search) => ["hotels", "list", { page, search }],
    detail: (id) => ["hotels", "detail", id],
};

export const fetchHotels = async (page, search) => {
    const res = await API.get("/hotels", { params: { search, page, limit: PAGE_SIZE } });
    return res.data;
};

export const fetchAllHotels = async () => {
    const res = await API.get("/hotels", { params: { limit: ALL_HOTELS_LIMIT } });
    return res.data;
};

export const fetchHotelById = async (id) => {
    const res = await API.get(`/hotels/${id}`);
    return res.data;
};

export const useHotels = (page, search) => {
    return useQuery({
        queryKey: hotelsKeys.list(page, search),
        queryFn: () => fetchHotels(page, search),
        placeholderData: keepPreviousData,
    });
};

export const useHotel = (id) => {
    return useQuery({
        queryKey: hotelsKeys.detail(id),
        queryFn: () => fetchHotelById(id),
        enabled: !!id,
    });
};

export const useAllHotels = ({ enabled = true } = {}) => {
    return useQuery({
        queryKey: hotelsKeys.all,
        queryFn: fetchAllHotels,
        staleTime: STALE_TIME_5M,
        enabled,
    });
};
