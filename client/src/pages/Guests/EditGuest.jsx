import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../context/AuthContext";
import { useGuest, guestsKeys } from "../../hooks/useGuests";
import { bookingsKeys } from "../../hooks/useBookings";
import FieldError from "../../components/FieldError";
import API from "../../api/axios";
import { validateGuestForm } from "../../utils/formValidation";

const EditGuest = () => {
    const { user } = useAuth();
    const [error, setError] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { id } = useParams();

    const { data: guestData, isLoading: guestLoading, isError: guestLoadError, error: guestFetchError } = useGuest(id);
    const [form, setForm] = useState({
        name: "",
        email: "",
        phone: "",
        address: "",
        idProof: "Citizenship",
        idNumber: "",
    });
    const [loadedGuestId, setLoadedGuestId] = useState(null);
    const [hotelInfo, setHotelInfo] = useState(null);

    if (guestData && loadedGuestId !== guestData._id) {
        setLoadedGuestId(guestData._id);
        setForm({
            name: guestData.name || "",
            email: guestData.email || "",
            phone: guestData.phone || "",
            address: guestData.address || "",
            idProof: guestData.idProof || "Citizenship",
            idNumber: guestData.idNumber || "",
        });
        setHotelInfo(guestData.hotel || null);
    }

    const displayError = error || (guestLoadError ? (guestFetchError?.response?.data?.message || "Failed to load guest") : "");

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
        setFieldErrors((prev) => ({ ...prev, [e.target.name]: "" }));
        setError("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        const nextErrors = validateGuestForm(form);
        setFieldErrors(nextErrors);
        if (Object.keys(nextErrors).length) return;

        setLoading(true);
        try {
            const res = await API.put(`/guests/${id}`, form);
            queryClient.setQueryData(guestsKeys.detail(id), res.data);
            queryClient.invalidateQueries({ queryKey: guestsKeys.all });
            queryClient.invalidateQueries({ queryKey: bookingsKeys.all });
            navigate("/guests");
        } catch (err) {
            setError(err.response?.data?.message || "Failed to update guest");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="form-page">
            <div className="form-card">
                <h2 className="form-title">Edit Guest</h2>

                {displayError && <div className="form-alert-error">{displayError}</div>}

                {user?.role === "SuperAdmin" && hotelInfo && (
                    <div className="form-group form-context-note">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6d6875" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
                            <circle cx="9" cy="7" r="4" />
                        </svg>
                        <span style={{ fontSize: "13px", color: "#6d6875" }}>
                            Hotel: <strong>{hotelInfo.name}</strong> — {hotelInfo.city}
                        </span>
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
                        <button type="submit" className="btn btn-primary btn-md" disabled={loading || guestLoading || !guestData}>
                            {loading ? "Updating..." : "Update Guest"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};


export default EditGuest;