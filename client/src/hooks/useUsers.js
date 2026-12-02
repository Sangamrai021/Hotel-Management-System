import { useQuery, keepPreviousData } from "@tanstack/react-query";
import API from "../api/axios";
import { PAGE_SIZE } from "../config/constants";

export const usersKeys = {
    all: ["users"],
    list: (page, search, role) => ["users", "list", { page, search, role }],
    detail: (id) => ["users", "detail", id],
};

export const fetchUsers = async (page, search, role) => {
    const res = await API.get("/users", { params: { search, role, page, limit: PAGE_SIZE } });
    return res.data;
};

export const fetchUserById = async (id) => {
    const res = await API.get(`/users/${id}`);
    return res.data;
};

export const useUsers = (page, search, role) => {
    return useQuery({
        queryKey: usersKeys.list(page, search, role),
        queryFn: () => fetchUsers(page, search, role),
        placeholderData: keepPreviousData,
    });
};

export const useUser = (id) => {
    return useQuery({
        queryKey: usersKeys.detail(id),
        queryFn: () => fetchUserById(id),
        enabled: !!id,
    });
};
