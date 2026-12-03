import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../context/AuthContext";
import { useHotelContext } from "../../context/HotelScopeContext";
import { useAllHotels, hotelsKeys } from "../../hooks/useHotels";
import { roomsKeys } from "../../hooks/useRooms";
import { dashboardKeys } from "../../hooks/useDashboardStats";
import FieldError from "../../components/FieldError";
import API from "../../api/axios";
import { validateRoomForm } from "../../utils/formValidation";

const AddRoom = () => {
    const { user } = useAuth();
    const { selectedHotelId } = useHotelContext();
    const [form, setForm] = useState({
        roomNumber: "",
        roomType: "Standard",
        pricePerNight: "",
        description: "",
    });
    const [error, setError] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});
    const [loading, setLoading] = useState(false);
    const [selectedHotel, setSelectedHotel] = useState(selectedHotelId);
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const { data: hotelsData } = useAllHotels({ enabled: user?.role === "SuperAdmin" });
    const hotels = hotelsData?.hotels || hotelsData || [];

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
        setFieldErrors((prev) => ({ ...prev, [e.target.name]: "" }));
        setError("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        const nextErrors = validateRoomForm(
            { ...form, hotelId: selectedHotel },
            { requireHotel: user?.role === "SuperAdmin" }
        );
        setFieldErrors(nextErrors);
        if (Object.keys(nextErrors).length) return;

        setLoading(true);
        try {
            const payload = { ...form };
            if (user?.role === "SuperAdmin") payload.hotelId = selectedHotel;
            await API.post("/rooms", payload);
            queryClient.invalidateQueries({ queryKey: roomsKeys.all });
            queryClient.invalidateQueries({ queryKey: hotelsKeys.all });
            queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
            navigate("/rooms");
        } catch (err) {
            setError(err.response?.data?.message || "Failed to add room");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={styles.container}>
            <div style={styles.card}>
                <h2 style={styles.title}>Add Room</h2>

                {error && <div style={styles.error}>{error}</div>}

                {user?.role === "SuperAdmin" && (
                    <div style={styles.field}>
                        <label style={styles.label}>Hotel *</label>
                        <select
                            value={selectedHotel}
                            onChange={(e) => {
                                setSelectedHotel(e.target.value);
                                setFieldErrors((prev) => ({ ...prev, hotelId: "" }));
                                setError("");
                            }}
                            className={fieldErrors.hotelId ? "select input-error" : "select"}
                            style={styles.input}
                            aria-invalid={Boolean(fieldErrors.hotelId)}
                            required
                        >
                            <option value="">Select Hotel</option>
                            {hotels.map((h) => (
                                <option key={h._id} value={h._id}>{h.name} — {h.city}</option>
                            ))}
                        </select>
                        <FieldError message={fieldErrors.hotelId} />
                    </div>
                )}

                <form onSubmit={handleSubmit} noValidate>
                    <div style={styles.field}>
                        <label style={styles.label}>Room Number</label>
                        <input
                            name="roomNumber"
                            value={form.roomNumber}
                            onChange={handleChange}
                            className={fieldErrors.roomNumber ? "input input-error" : "input"}
                            style={styles.input}
                            placeholder="e.g. 101 or A-101"
                            pattern="^(?=.*[0-9])[a-zA-Z0-9-]+$"
                            title="Room number must contain at least one number"
                            aria-invalid={Boolean(fieldErrors.roomNumber)}
                            required

                        />
                        <FieldError message={fieldErrors.roomNumber} />
                    </div>

                    <div style={styles.field}>
                        <label style={styles.label}>Room Type</label>
                        <select
                            name="roomType"
                            value={form.roomType}
                            onChange={handleChange}
                            className={fieldErrors.roomType ? "select input-error" : "select"}
                            style={styles.input}
                            aria-invalid={Boolean(fieldErrors.roomType)}
                        >
                            <option value="Standard">Standard</option>
                            <option value="Deluxe">Deluxe</option>
                            <option value="Suite">Suite</option>
                        </select>
                        <FieldError message={fieldErrors.roomType} />
                    </div>

                    <div style={styles.field}>
                        <label style={styles.label}>Price Per Night (Rs.)</label>
                        <input
                            name="pricePerNight"
                            type="number"
                            value={form.pricePerNight}
                            onChange={handleChange}
                            className={fieldErrors.pricePerNight ? "input input-error" : "input"}
                            style={styles.input}
                            placeholder="e.g. 5000"
                            aria-invalid={Boolean(fieldErrors.pricePerNight)}
                            required
                        />
                        <FieldError message={fieldErrors.pricePerNight} />
                    </div>

                    <div style={styles.field}>
                        <label style={styles.label}>Description (optional)</label>
                        <textarea
                            name="description"
                            value={form.description}
                            onChange={handleChange}
                            style={{ ...styles.input, height: "80px", resize: "vertical" }}
                            placeholder="e.g. Sea facing room with balcony"
                        />
                    </div>

                    <div style={styles.buttons}>
                        <button type="button" onClick={() => navigate("/rooms")} className="btn btn-cancel" style={styles.cancelBtn}>
                            Cancel
                        </button>
                        <button type="submit" className="btn btn-primary" style={styles.submitBtn} disabled={loading}>
                            {loading ? "Adding..." : "Add Room"}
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
    buttons: { display: "flex", gap: "12px", marginTop: "24px" },
    cancelBtn: { flex: 1, padding: "10px", backgroundColor: "#f0f0f0", color: "#333", border: "none", borderRadius: "6px", fontSize: "15px" },
    submitBtn: { flex: 1, padding: "10px", backgroundColor: "#1a1a2e", color: "white", border: "none", borderRadius: "6px", fontSize: "15px" },
};

export default AddRoom;