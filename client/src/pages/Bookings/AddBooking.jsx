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
        <div style={styles.container}>
            <div style={styles.card}>
                <h2 style={styles.title}>Add Booking</h2>

                {error && <div style={styles.error}>{error}</div>}

                <form onSubmit={handleSubmit} noValidate>
                    <div style={styles.field}>
                        <label style={styles.label}>Guest</label>
                        <select
                            name="guest"
                            value={form.guest}
                            onChange={handleChange}
                            className={fieldErrors.guest ? "select input-error" : "select"}
                            style={styles.input}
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

                    <div style={styles.field}>
                        <label style={styles.label}>Room</label>
                        <select
                            name="room"
                            value={form.room}
                            onChange={handleChange}
                            className={fieldErrors.room ? "select input-error" : "select"}
                            style={styles.input}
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

                    <div style={styles.field}>
                        <label style={styles.label}>Check In</label>
                        <input
                            name="checkIn"
                            type="date"
                            min={today}
                            value={form.checkIn}
                            onChange={handleChange}
                            className={fieldErrors.checkIn ? "input input-error" : "input"}
                            style={styles.input}
                            aria-invalid={Boolean(fieldErrors.checkIn)}
                            required
                        />
                        <FieldError message={fieldErrors.checkIn} />
                    </div>

                    <div style={styles.field}>
                        <label style={styles.label}>Check Out</label>
                        <input
                            name="checkOut"
                            type="date"
                            min={minCheckOut}
                            value={form.checkOut}
                            onChange={handleChange}
                            className={fieldErrors.checkOut ? "input input-error" : "input"}
                            style={styles.input}
                            aria-invalid={Boolean(fieldErrors.checkOut)}
                            required
                        />
                        <FieldError message={fieldErrors.checkOut} />
                    </div>

                    <button type="button" onClick={checkAvailability} className="btn btn-success" style={styles.checkBtn} disabled={loading || checking}>
                        {checking ? "Checking..." : "Check Availability"}
                    </button>

                    {availability === true && (
                        <div style={styles.available}>Room is available for selected dates</div>
                    )}
                    {availability === false && (
                        <div style={styles.notAvailable}>Room is not available for selected dates</div>
                    )}
                    {availability !== true && (
                        <div style={{ marginTop: "8px", color: "#666", fontSize: "13px", textAlign: "center" }}>
                            Check availability to enable booking.
                        </div>
                    )}

                    <div style={styles.buttons}>
                        <button type="button" onClick={() => navigate("/bookings")} className="btn btn-cancel" style={styles.cancelBtn}>
                            Cancel
                        </button>
                        <button type="submit" className="btn btn-primary" style={styles.submitBtn} disabled={loading || checking || availability !== true}>
                            {loading ? "Creating..." : "Create Booking"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

const styles = {
    container: { display: "flex", justifyContent: "center", padding: "40px 24px" },
    card: { backgroundColor: "white", padding: "36px", borderRadius: "12px", boxShadow: "0 2px 10px rgba(0,0,0,0.08)", width: "100%", maxWidth: "500px" },
    title: { fontSize: "22px", color: "#1a1a2e", marginBottom: "24px" },
    error: { backgroundColor: "#ffe0e0", color: "#c0392b", padding: "10px", borderRadius: "6px", marginBottom: "16px" },
    field: { marginBottom: "16px" },
    label: { display: "block", marginBottom: "6px", fontWeight: "bold", color: "#333" },
    input: { width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #ccc", fontSize: "15px", boxSizing: "border-box" },
    checkBtn: { width: "100%", padding: "10px", backgroundColor: "#2a9d8f", color: "white", border: "none", borderRadius: "6px", fontSize: "15px", marginBottom: "12px" },
    available: { backgroundColor: "#d4edda", color: "#155724", padding: "10px", borderRadius: "6px", marginBottom: "12px", textAlign: "center" },
    notAvailable: { backgroundColor: "#f8d7da", color: "#721c24", padding: "10px", borderRadius: "6px", marginBottom: "12px", textAlign: "center" },
    buttons: { display: "flex", gap: "12px", marginTop: "24px" },
    cancelBtn: { flex: 1, padding: "10px", backgroundColor: "#f0f0f0", color: "#333", border: "none", borderRadius: "6px", fontSize: "15px" },
    submitBtn: { flex: 1, padding: "10px", backgroundColor: "#1a1a2e", color: "white", border: "none", borderRadius: "6px", fontSize: "15px" },
};

export default AddBooking;