import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../context/AuthContext";
import { useHotelContext } from "../../context/HotelScopeContext";
import { useAllHotels } from "../../hooks/useHotels";
import { guestsKeys } from "../../hooks/useGuests";
import { dashboardKeys } from "../../hooks/useDashboardStats";
import FieldError from "../../components/FieldError";
import API from "../../api/axios";
import { validateGuestForm } from "../../utils/formValidation";

const AddGuest = () => {
    const { user } = useAuth();
    const { selectedHotelId } = useHotelContext();
    const [form, setForm] = useState({
        name: "",
        email: "",
        phone: "",
        address: "",
        idProof: "Citizenship",
        idNumber: "",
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

        const nextErrors = validateGuestForm(
            { ...form, hotelId: selectedHotel },
            { requireHotel: user?.role === "SuperAdmin" }
        );
        setFieldErrors(nextErrors);
        if (Object.keys(nextErrors).length) return;

        setLoading(true);
        try {
            const payload = { ...form };
            if (user?.role === "SuperAdmin") payload.hotelId = selectedHotel;
            await API.post("/guests", payload);
            queryClient.invalidateQueries({ queryKey: guestsKeys.all });
            queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
            navigate("/guests");
        } catch (err) {
            setError(err.response?.data?.message || "Failed to add guest");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="form-page">
            <div className="form-card">
                <h2 className="form-title">Add Guest</h2>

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
                        <label className="form-label">Full Name</label>
                        <input
                            name="name"
                            value={form.name}
                            onChange={handleChange}
                            className={fieldErrors.name ? "input input-error" : "input"}
                            placeholder="e.g. John Doe"
                            pattern="^[a-zA-Z\s]+$"
                            title="Name can only contain letters and spaces"
                            aria-invalid={Boolean(fieldErrors.name)}
                            required
                        />
                        <FieldError message={fieldErrors.name} />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Email</label>
                        <input
                            name="email"
                            type="email"
                            value={form.email}
                            onChange={handleChange}
                            className={fieldErrors.email ? "input input-error" : "input"}
                            placeholder="e.g. john@gmail.com"
                            pattern="^[^\s@]+@[^\s@]{4,}\.[^\s@]{2,}$"
                            title="Please enter a valid email address (e.g. john@gmail.com)"
                            aria-invalid={Boolean(fieldErrors.email)}
                            required
                        />
                        <FieldError message={fieldErrors.email} />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Phone (10 digits)</label>
                        <input
                            name="phone"
                            value={form.phone}
                            onChange={handleChange}
                            className={fieldErrors.phone ? "input input-error" : "input"}
                            placeholder="e.g. 9800000000"
                            pattern="^(97|98)[0-9]{8}$"
                            title="Phone number must start with 97 or 98 and be exactly 10 digits"
                            aria-invalid={Boolean(fieldErrors.phone)}
                            required
                        />
                        <FieldError message={fieldErrors.phone} />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Address (optional)</label>
                        <input
                            name="address"
                            value={form.address}
                            onChange={handleChange}
                            className="input"
                            placeholder="e.g. Kathmandu"
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label">ID Proof Type</label>
                        <select
                            name="idProof"
                            value={form.idProof}
                            onChange={handleChange}
                            className={fieldErrors.idProof ? "select input-error" : "select"}
                            aria-invalid={Boolean(fieldErrors.idProof)}
                        >
                            <option value="Citizenship">Citizenship</option>
                            <option value="Passport">Passport</option>
                            <option value="License">License</option>
                        </select>
                        <FieldError message={fieldErrors.idProof} />
                    </div>

                    <div className="form-group">
                        <label className="form-label">ID Number</label>
                        <input
                            name="idNumber"
                            value={form.idNumber}
                            onChange={handleChange}
                            className={fieldErrors.idNumber ? "input input-error" : "input"}
                            placeholder="e.g. 12346789"
                            pattern="^[0-9]+$"
                            title="ID number must contain numbers only"
                            aria-invalid={Boolean(fieldErrors.idNumber)}
                            required
                        />
                        <FieldError message={fieldErrors.idNumber} />
                    </div>

                    <div className="form-actions">
                        <button type="button" onClick={() => navigate("/guests")} className="btn btn-cancel btn-md">
                            Cancel
                        </button>
                        <button type="submit" className="btn btn-primary btn-md" disabled={loading}>
                            {loading ? "Adding..." : "Add Guest"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};


export default AddGuest;