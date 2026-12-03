import { PASSWORD_MIN_LENGTH } from "../config/constants";

const ROOM_NUMBER_REGEX = /^(?=.*[0-9])[a-zA-Z0-9-]+$/;
const NAME_REGEX = /^[a-zA-Z\s]+$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]{4,}\.[^\s@]{2,}$/;
const GUEST_PHONE_REGEX = /^(97|98)[0-9]{8}$/;
const HOTEL_PHONE_REGEX = /^[0-9]{10}$/;
const ID_NUMBER_REGEX = /^[0-9]+$/;
const ROOM_TYPES = ["Standard", "Deluxe", "Suite"];
const ID_PROOFS = ["Citizenship", "Passport", "License"];
const USER_ROLES = ["SuperAdmin", "Manager", "Receptionist", "Accountant"];

const isEmpty = (value) => value === undefined || value === null || String(value).trim() === "";

export const getLocalDateString = (date = new Date()) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
};

export const addDaysToDateString = (dateStr, days) => {
    const [year, month, day] = dateStr.split("-").map(Number);
    const date = new Date(year, month - 1, day + days);
    return getLocalDateString(date);
};

export const validateRoomForm = (form, { requireHotel = false } = {}) => {
    const errors = {};

    if (isEmpty(form.roomNumber)) errors.roomNumber = "Room number is required";
    else if (!ROOM_NUMBER_REGEX.test(form.roomNumber))
        errors.roomNumber = "Room number must contain at least one number";

    if (isEmpty(form.roomType)) errors.roomType = "Room type is required";
    else if (!ROOM_TYPES.includes(form.roomType))
        errors.roomType = "Room type must be Standard, Deluxe, or Suite";

    if (isEmpty(form.pricePerNight)) errors.pricePerNight = "Price per night is required";
    else if (!Number.isFinite(Number(form.pricePerNight)) || Number(form.pricePerNight) < 1)
        errors.pricePerNight = "Price must be a positive number";

    if (requireHotel && isEmpty(form.hotelId)) errors.hotelId = "Hotel is required";

    return errors;
};

export const validateGuestForm = (form, { requireHotel = false } = {}) => {
    const errors = {};

    if (isEmpty(form.name)) errors.name = "Guest name is required";
    else if (!NAME_REGEX.test(form.name))
        errors.name = "Name can only contain letters and spaces";

    if (isEmpty(form.email)) errors.email = "Email is required";
    else if (!EMAIL_REGEX.test(form.email))
        errors.email = "Please enter a valid email address";

    if (isEmpty(form.phone)) errors.phone = "Phone number is required";
    else if (!GUEST_PHONE_REGEX.test(form.phone))
        errors.phone = "Phone number must start with 97 or 98 and be exactly 10 digits";

    if (isEmpty(form.idProof)) errors.idProof = "ID proof type is required";
    else if (!ID_PROOFS.includes(form.idProof))
        errors.idProof = "ID proof must be Citizenship, Passport, or License";

    if (isEmpty(form.idNumber)) errors.idNumber = "ID number is required";
    else if (!ID_NUMBER_REGEX.test(form.idNumber))
        errors.idNumber = "ID number must contain numbers only";

    if (requireHotel && isEmpty(form.hotelId)) errors.hotelId = "Hotel is required";

    return errors;
};

export const validateBookingForm = (form) => {
    const errors = {};
    const today = getLocalDateString();

    if (isEmpty(form.guest)) errors.guest = "Guest is required";
    if (isEmpty(form.room)) errors.room = "Room is required";
    if (isEmpty(form.checkIn)) errors.checkIn = "Check-in date is required";
    else if (form.checkIn < today)
        errors.checkIn = "Check-in date cannot be in the past";

    if (isEmpty(form.checkOut)) errors.checkOut = "Check-out date is required";
    else if (!isEmpty(form.checkIn) && new Date(form.checkOut) <= new Date(form.checkIn))
        errors.checkOut = "Check-out date must be after check-in date";
    else if (form.checkOut < today)
        errors.checkOut = "Check-out date cannot be in the past";
    else if (form.checkOut === today)
        errors.checkOut = "Check-out date must be after today";

    return errors;
};

export const validateHotelForm = (form) => {
    const errors = {};

    if (isEmpty(form.name)) errors.name = "Hotel name is required";
    if (isEmpty(form.address)) errors.address = "Address is required";
    if (isEmpty(form.city)) errors.city = "City is required";

    if (isEmpty(form.phone)) errors.phone = "Phone is required";
    else if (!HOTEL_PHONE_REGEX.test(form.phone))
        errors.phone = "Phone must be 10 digits";

    if (isEmpty(form.email)) errors.email = "Email is required";
    else if (!EMAIL_REGEX.test(form.email))
        errors.email = "Please enter a valid email";

    return errors;
};

export const validateUserForm = (form, { isEdit = false } = {}) => {
    const errors = {};

    if (isEmpty(form.name)) errors.name = "Name is required";
    else if (!NAME_REGEX.test(form.name))
        errors.name = "Name can only contain letters and spaces";

    if (isEmpty(form.email)) errors.email = "Email is required";
    else if (!EMAIL_REGEX.test(form.email))
        errors.email = "Please enter a valid email";

    if (!isEdit && isEmpty(form.password)) errors.password = "Password is required";
    else if (!isEmpty(form.password) && form.password.length < PASSWORD_MIN_LENGTH)
        errors.password = "Password must be at least 8 characters";

    if (isEmpty(form.role)) errors.role = "Role is required";
    else {
        if (!USER_ROLES.includes(form.role))
            errors.role = "Role must be SuperAdmin, Manager, Receptionist or Accountant";
        if (form.role !== "SuperAdmin" && isEmpty(form.hotel))
            errors.hotel = "Hotel assignment is required for this role";
    }

    return errors;
};
