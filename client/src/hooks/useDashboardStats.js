import { useQuery } from "@tanstack/react-query";
import API from "../api/axios";

export const dashboardKeys = {
    all: ["dashboard"],
    stats: (hotelId) => ["dashboard", "stats", { hotelId }],
};

export const fetchDashboardStats = async (hotelId) => {
    const res = await API.get("/dashboard/stats", { params: { hotelId: hotelId || undefined } });
    return res.data;
};

export const useDashboardStats = (hotelId) => {
    return useQuery({
        queryKey: dashboardKeys.stats(hotelId),
        queryFn: () => fetchDashboardStats(hotelId),
    });
};
