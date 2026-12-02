import { createContext, useContext } from "react";

export const HotelContext = createContext();

export const useHotelContext = () => useContext(HotelContext);
