import { useCallback, useEffect, useState } from "react";
import { useAuth } from "./AuthContext";
import { HotelContext } from "./HotelScopeContext";

const STORAGE_KEY = "selectedHotelId";
const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

const readStoredHotelId = () => {
    try {
        const stored = localStorage.getItem(STORAGE_KEY) || "";
        return OBJECT_ID_PATTERN.test(stored) ? stored : "";
    } catch {
        return "";
    }
};

const persistHotelId = (hotelId) => {
    try {
        if (hotelId) localStorage.setItem(STORAGE_KEY, hotelId);
        else localStorage.removeItem(STORAGE_KEY);
    } catch {
        return;
    }
};

export const HotelProvider = ({ children }) => {
    const { user } = useAuth();
    const [storedHotelId, setStoredHotelId] = useState(readStoredHotelId);

    const setSelectedHotelId = useCallback((hotelId) => {
        const next = OBJECT_ID_PATTERN.test(hotelId || "") ? hotelId : "";
        persistHotelId(next);
        setStoredHotelId(next);
    }, []);

    useEffect(() => {
        const reset = () => {
            persistHotelId("");
            setStoredHotelId("");
        };
        window.addEventListener("auth:scope-reset", reset);
        return () => window.removeEventListener("auth:scope-reset", reset);
    }, []);

    const selectedHotelId = user?.role === "SuperAdmin" ? storedHotelId : "";

    return (
        <HotelContext.Provider value={{ selectedHotelId, setSelectedHotelId }}>
            {children}
        </HotelContext.Provider>
    );
};
