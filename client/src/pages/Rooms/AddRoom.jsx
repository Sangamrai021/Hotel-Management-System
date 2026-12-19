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
        <div className="form-page">
            <div className="form-card">
                <h2 className="form-title">Add Room</h2>

                {error && <div className="form-alert-error">{error}</div>}

                {user?.role === "SuperAdmin" && (
                    <div className="form-group">
                        <label className="form-label">Hotel *</label>
                        <select
                            value={selectedHotel}
                            onChange={(e) => {
                                setSelectedHotel(e.target.value);
                                setFieldErrors((prev) => ({ ...prev, hotelId: "" }));
                                setError("");
                            }}
                            className={fieldErrors.hotelId ? "select input-error" : "select"}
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
                    <div className="form-group">
                        <label className="form-label">Room Number</label>
                        <input
                            name="roomNumber"
                            value={form.roomNumber}
                            onChange={handleChange}
                            className={fieldErrors.roomNumber ? "input input-error" : "input"}
                            placeholder="e.g. 101 or A-101"
                            pattern="^(?=.*[0-9])[a-zA-Z0-9-]+$"
                            title="Room number must contain at least one number"
                            aria-invalid={Boolean(fieldErrors.roomNumber)}
                            required

                        />
                        <FieldError message={fieldErrors.roomNumber} />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Room Type</label>
                        <select
                            name="roomType"
                            value={form.roomType}
                            onChange={handleChange}
                            className={fieldErrors.roomType ? "select input-error" : "select"}
                            aria-invalid={Boolean(fieldErrors.roomType)}
                        >
                            <option value="Standard">Standard</option>
                            <option value="Deluxe">Deluxe</option>
                            <option value="Suite">Suite</option>
                        </select>
                        <FieldError message={fieldErrors.roomType} />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Price Per Night (Rs.)</label>
                        <input
                            name="pricePerNight"
                            type="number"
                            value={form.pricePerNight}
                            onChange={handleChange}
                            className={fieldErrors.pricePerNight ? "input input-error" : "input"}
                            placeholder="e.g. 5000"
                            aria-invalid={Boolean(fieldErrors.pricePerNight)}
                            required
                        />
                        <FieldError message={fieldErrors.pricePerNight} />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Description (optional)</label>
                        <textarea
                            name="description"
                            value={form.description}
                            onChange={handleChange}
                            className="input" style={{ minHeight: "80px", resize: "vertical" }}
                            placeholder="e.g. Sea facing room with balcony"
                        />
                    </div>

                    <div className="form-actions">
                        <button type="button" onClick={() => navigate("/rooms")} className="btn btn-cancel btn-md">
                            Cancel
                        </button>
                        <button type="submit" className="btn btn-primary btn-md" disabled={loading}>
                            {loading ? "Adding..." : "Add Room"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};


export default AddRoom;