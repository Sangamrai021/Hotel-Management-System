import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../context/AuthContext";
import { useRoom, roomsKeys } from "../../hooks/useRooms";
import { bookingsKeys } from "../../hooks/useBookings";
import { dashboardKeys } from "../../hooks/useDashboardStats";
import FieldError from "../../components/FieldError";
import API from "../../api/axios";
import { validateRoomForm } from "../../utils/formValidation";

const EditRoom = () => {
    const { user } = useAuth();
    const [error, setError] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { id } = useParams();

    const { data: roomData, isLoading: roomLoading, isError: roomLoadError, error: roomFetchError } = useRoom(id);
    const [form, setForm] = useState({
        roomNumber: "",
        roomType: "Standard",
        pricePerNight: "",
        description: "",
        status: "Available",
    });
    const [loadedRoomId, setLoadedRoomId] = useState(null);
    const [hotelInfo, setHotelInfo] = useState(null);

    if (roomData && loadedRoomId !== roomData._id) {
        setLoadedRoomId(roomData._id);
        setForm({
            roomNumber: roomData.roomNumber || "",
            roomType: roomData.roomType || "Standard",
            pricePerNight: roomData.pricePerNight ?? "",
            description: roomData.description || "",
            status: roomData.status || "Available",
        });
        setHotelInfo(roomData.hotel || null);
    }

    const displayError = error || (roomLoadError ? (roomFetchError?.response?.data?.message || "Failed to load room") : "");

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
        setFieldErrors((prev) => ({ ...prev, [e.target.name]: "" }));
        setError("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        const nextErrors = validateRoomForm(form);
        setFieldErrors(nextErrors);
        if (Object.keys(nextErrors).length) return;

        setLoading(true);
        try {
            const res = await API.put(`/rooms/${id}`, form);
            queryClient.setQueryData(roomsKeys.detail(id), res.data);
            queryClient.invalidateQueries({ queryKey: roomsKeys.all });
            queryClient.invalidateQueries({ queryKey: bookingsKeys.all });
            queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
            navigate("/rooms");
        } catch (err) {
            setError(err.response?.data?.message || "Failed to update room");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="form-page">
            <div className="form-card">
                <h2 className="form-title">Edit Room</h2>

                {displayError && <div className="form-alert-error">{displayError}</div>}

                {user?.role === "SuperAdmin" && hotelInfo && (
                    <div className="form-group form-context-note">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6d6875" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="4" y="2" width="16" height="20" rx="1" />
                            <path d="M9 2v4h6V2M9 10h2v2H9zm4 0h2v2h-2zM9 14h2v2H9zm4 0h2v2h-2z" />
                        </svg>
                        <span style={{ fontSize: "13px", color: "#6d6875" }}>
                            Hotel: <strong>{hotelInfo.name}</strong> — {hotelInfo.city}
                        </span>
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
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Status</label>
                        <select name="status" value={form.status} onChange={handleChange} className="input">
                            <option value="Available">Available</option>
                            <option value="Occupied">Occupied</option>
                        </select>
                    </div>

                    <div className="form-actions">
                        <button type="button" onClick={() => navigate("/rooms")} className="btn btn-cancel btn-md">
                            Cancel
                        </button>
                        <button type="submit" className="btn btn-primary btn-md" disabled={loading || roomLoading || !roomData}>
                            {loading ? "Updating..." : "Update Room"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};


export default EditRoom;