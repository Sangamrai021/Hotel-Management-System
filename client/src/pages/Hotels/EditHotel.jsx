import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useHotel, hotelsKeys } from "../../hooks/useHotels";
import FieldError from "../../components/FieldError";
import API from "../../api/axios";
import { validateHotelForm } from "../../utils/formValidation";

const EditHotel = () => {
    const [error, setError] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { id } = useParams();

    const { data: hotelData, isLoading: hotelLoading, isError: hotelLoadError, error: hotelFetchError } = useHotel(id);
    const [form, setForm] = useState({
        name: "",
        address: "",
        city: "",
        phone: "",
        email: "",
    });
    const [loadedHotelId, setLoadedHotelId] = useState(null);

    if (hotelData && loadedHotelId !== hotelData._id) {
        setLoadedHotelId(hotelData._id);
        setForm({
            name: hotelData.name || "",
            address: hotelData.address || "",
            city: hotelData.city || "",
            phone: hotelData.phone || "",
            email: hotelData.email || "",
        });
    }

    const displayError = error || (hotelLoadError ? (hotelFetchError?.response?.data?.message || "Failed to load hotel") : "");

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
        setFieldErrors((prev) => ({ ...prev, [e.target.name]: "" }));
        setError("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        const nextErrors = validateHotelForm(form);
        setFieldErrors(nextErrors);
        if (Object.keys(nextErrors).length) return;

        setLoading(true);
        try {
            const res = await API.put(`/hotels/${id}`, form);
            queryClient.setQueryData(hotelsKeys.detail(id), (prev) => (prev ? { ...prev, ...res.data } : res.data));
            queryClient.invalidateQueries({ queryKey: hotelsKeys.all });
            navigate("/hotels");
        } catch (err) {
            setError(err.response?.data?.message || "Failed to update hotel");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="form-page">
            <div className="form-card">
                <h2 className="form-title">Edit Hotel</h2>
                <p className="form-subtitle">Update hotel details</p>

                {displayError && <div className="form-alert-error">{displayError}</div>}

                <form onSubmit={handleSubmit} noValidate>
                    <div className="form-group">
                        <label className="form-label">Hotel Name *</label>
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
                        <label className="form-label">Address *</label>
                        <input
                            name="address"
                            value={form.address}
                            onChange={handleChange}
                            className={fieldErrors.address ? "input input-error" : "input"}
                            aria-invalid={Boolean(fieldErrors.address)}
                            required
                        />
                        <FieldError message={fieldErrors.address} />
                    </div>

                    <div className="form-group">
                        <label className="form-label">City *</label>
                        <input
                            name="city"
                            value={form.city}
                            onChange={handleChange}
                            className={fieldErrors.city ? "input input-error" : "input"}
                            aria-invalid={Boolean(fieldErrors.city)}
                            required
                        />
                        <FieldError message={fieldErrors.city} />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Phone *</label>
                        <input
                            name="phone"
                            value={form.phone}
                            onChange={handleChange}
                            className={fieldErrors.phone ? "input input-error" : "input"}
                            pattern="^[0-9]{10}$"
                            title="Phone must be exactly 10 digits"
                            aria-invalid={Boolean(fieldErrors.phone)}
                            required
                        />
                        <FieldError message={fieldErrors.phone} />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Email *</label>
                        <input
                            name="email"
                            type="email"
                            value={form.email}
                            onChange={handleChange}
                            className={fieldErrors.email ? "input input-error" : "input"}
                            aria-invalid={Boolean(fieldErrors.email)}
                            required
                        />
                        <FieldError message={fieldErrors.email} />
                    </div>

                    <div className="form-actions">
                        <button
                            type="button"
                            onClick={() => navigate("/hotels")}
                            className="btn btn-cancel"

                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="btn btn-primary btn-md"
                            disabled={loading || hotelLoading || !hotelData}
                        >
                            {loading ? "Updating..." : "Update Hotel"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};


export default EditHotel;