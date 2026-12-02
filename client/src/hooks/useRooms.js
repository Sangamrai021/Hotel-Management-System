import { useQuery, keepPreviousData } from "@tanstack/react-query";
import API from "../api/axios";
import { PAGE_SIZE } from "../config/constants";

export const roomsKeys = {
    all: ["rooms"],
    list: (page, search, roomType, status, hotelId) => ["rooms", "list", { page, search, roomType, status, hotelId }],
    detail: (id) => ["rooms", "detail", id],
};

export const fetchRooms = async (page, search, roomType, status, hotelId) => {
    const res = await API.get("/rooms", { params: { search, roomType, status, page, limit: PAGE_SIZE, hotelId: hotelId || undefined } });
    return res.data;
};

export const fetchRoomById = async (id) => {
    const res = await API.get(`/rooms/${id}`);
    return res.data;
};

export const useRooms = (page, search, roomType, status, hotelId) => {
    return useQuery({
        queryKey: roomsKeys.list(page, search, roomType, status, hotelId),
        queryFn: () => fetchRooms(page, search, roomType, status, hotelId),
        placeholderData: keepPreviousData,
    });
};

export const useRoom = (id) => {
    return useQuery({
        queryKey: roomsKeys.detail(id),
        queryFn: () => fetchRoomById(id),
        enabled: !!id,
    });
};
