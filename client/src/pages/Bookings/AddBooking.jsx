import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../context/AuthContext";
import { useHotelContext } from "../../context/HotelScopeContext";
import { bookingsKeys } from "../../hooks/useBookings";
import { roomsKeys } from "../../hooks/useRooms";
import { dashboardKeys } from "../../hooks/useDashboardStats";
import FieldError from "../../components/FieldError";
import API from "../../api/axios";
import { DROPDOWN_LIMIT, STALE_TIME_5M } from "../../config/constants";
import { addDaysToDateString, getLocalDateString, validateBookingForm } from "../../utils/formValidation";

const AddBooking = () => {
    const { user } = useAuth();
    const { selectedHotelId } = useHotelContext();
    const hotelId = user?.role === "SuperAdmin" ? selectedHotelId || undefined : undefined;
    const [form, setForm] = useState({
        guest: "",
        room: "",
        checkIn: "",
        checkOut: "",
    });
    const [availability, setAvailability] = useState(null);
    const [checking, setChecking] = useState(false);
    const [error, setError] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const { data: guestsData } = useQuery({
        queryKey: ["guests", "dropdown", { hotelId }],
        queryFn: () => API.get("/guests", { params: { limit: DROPDOWN_LIMIT, hotelId } }).then(r => r.data),
        staleTime: STALE_TIME_5M,
    });
    const { data: roomsData } = useQuery({
        queryKey: ["rooms", "dropdown", { hotelId }],
        queryFn: () => API.get("/rooms", { params: { limit: DROPDOWN_LIMIT, hotelId } }).then(r => r.data),
        staleTime: STALE_TIME_5M,
    });

    const guests = guestsData?.guests || [];
    const rooms = roomsData?.rooms || [];
    const today = getLocalDateString();
    const minCheckOut = form.checkIn && form.checkIn >= today
        ? addDaysToDateString(form.checkIn, 1)
        : addDaysToDateString(today, 1);

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
        setFieldErrors((prev) => ({
            ...prev,
            [e.target.name]: "",
            ...(e.target.name === "checkIn" ? { checkOut: "" } : {}),
        }));
        setError("");
        setAvailability(null);
    };

    const checkAvailability = async () => {
        setError("");
        setAvailability(null);
        const allErrors = validateBookingForm(form);
        const availabilityErrors = {};
        if (allErrors.room) availabilityErrors.room = allErrors.room;
        if (allErrors.checkIn) availabilityErrors.checkIn = allErrors.checkIn;
        if (allErrors.checkOut) availabilityErrors.checkOut = allErrors.checkOut;

        if (Object.keys(availabilityErrors).length) {
            setFieldErrors((prev) => ({ ...prev, ...availabilityErrors }));
            return;
        }

        setChecking(true);
        try {
            const res = await API.get("/bookings/check-availability", {
                params: { roomId: form.room, checkIn: form.checkIn, checkOut: form.checkOut },
            });
            if (typeof res.data?.available !== "boolean") {
                throw new Error("Invalid availability response");
            }
            setAvailability(res.data.available);
        } catch (err) {
            setError(err.response?.data?.message || "Failed to check availability");
        } finally {
            setChecking(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        const nextErrors = validateBookingForm(form);
        setFieldErrors(nextErrors);
        if (Object.keys(nextErrors).length) return;
        if (availability !== true) {
            setError("Check room availability before creating the booking");
            return;
        }

        setLoading(true);
        try {
            await API.post("/bookings", form);
            queryClient.invalidateQueries({ queryKey: bookingsKeys.all });
            queryClient.invalidateQueries({ queryKey: roomsKeys.all });
            queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
            navigate("/bookings");
        } catch (err) {
            setError(err.response?.data?.message || "Failed to create booking");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="form-page">
            <div className="form-card">
                <h2 className="form-title">Add Booking</h2>

                {error && <div className="form-alert-error">{error}</div>}

                <form onSubmit={handleSubmit} noValidate>
                    <div className="form-group">
                        <label className="form-label">Guest</label>
                        <select
                            name="guest"
                            value={form.guest}
                            onChange={handleChange}
                            className={fieldErrors.guest ? "select input-error" : "select"}
                            aria-invalid={Boolean(fieldErrors.guest)}
                            required
                        >
                            <option value="">Select Guest</option>
                            {guests.map((g) => (
                                <option key={g._id} value={g._id}>{g.name} — {g.email}</option>
                            ))}
                        </select>
                        <FieldError message={fieldErrors.guest} />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Room</label>
                        <select
                            name="room"
                            value={form.room}
                            onChange={handleChange}
                            className={fieldErrors.room ? "select input-error" : "select"}
                            aria-invalid={Boolean(fieldErrors.room)}
                            required
                        >
                            <option value="">Select Room</option>
                            {rooms.map((r) => (
                                <option key={r._id} value={r._id}>
                                    {r.roomNumber} — {r.roomType} — Rs. {r.pricePerNight.toLocaleString()}/night
                                </option>
                            ))}
                        </select>
                        <FieldError message={fieldErrors.room} />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Check In</label>
                        <input
                            name="checkIn"
                            type="date"
                            min={today}
                            value={form.checkIn}
                            onChange={handleChange}
                            className={fieldErrors.checkIn ? "input input-error" : "input"}
                            aria-invalid={Boolean(fieldErrors.checkIn)}
                            required
                        />
                        <FieldError message={fieldErrors.checkIn} />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Check Out</label>
                        <input
                            name="checkOut"
                            type="date"
                            min={minCheckOut}
                            value={form.checkOut}
                            onChange={handleChange}
                            className={fieldErrors.checkOut ? "input input-error" : "input"}
                            aria-invalid={Boolean(fieldErrors.checkOut)}
                            required
                        />
                        <FieldError message={fieldErrors.checkOut} />
                    </div>

                    <button type="button" onClick={checkAvailability} className="btn btn-success btn-full" disabled={loading || checking}>
                        {checking ? "Checking..." : "Check Availability"}
                    </button>

                    {availability === true && (
                        <div className="form-availability form-availability-ok">Room is available for selected dates</div>
                    )}
                    {availability === false && (
                        <div className="form-availability form-availability-no">Room is not available for selected dates</div>
                    )}
                    {availability !== true && (
                        <div className="form-hint">
                            Check availability to enable booking.
                        </div>
                    )}

                    <div className="form-actions">
                        <button type="button" onClick={() => navigate("/bookings")} className="btn btn-cancel btn-md">
                            Cancel
                        </button>
                        <button type="submit" className="btn btn-primary btn-md" disabled={loading || checking || availability !== true}>
                            {loading ? "Creating..." : "Create Booking"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};


export default AddBooking;