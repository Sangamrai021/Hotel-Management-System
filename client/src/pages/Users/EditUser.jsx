import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useUser, usersKeys } from "../../hooks/useUsers";
import { useAllHotels, hotelsKeys } from "../../hooks/useHotels";
import FieldError from "../../components/FieldError";
import API from "../../api/axios";
import { validateUserForm } from "../../utils/formValidation";

const EditUser = () => {
    const [error, setError] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { id } = useParams();

    const { data: userData, isLoading: userLoading, isError: userLoadError, error: userFetchError } = useUser(id);
    const { data: hotelsData } = useAllHotels();
    const hotels = hotelsData?.hotels || [];

    const [form, setForm] = useState({
        name: "",
        email: "",
        password: "",
        role: "",
        hotel: "",
        phone: "",
        isActive: true,
    });
    const [loadedUserId, setLoadedUserId] = useState(null);

    if (userData && loadedUserId !== userData._id) {
        setLoadedUserId(userData._id);
        setForm({
            name: userData.name || "",
            email: userData.email || "",
            password: "",
            role: userData.role || "",
            hotel: userData.hotel?._id || "",
            phone: userData.phone || "",
            isActive: userData.isActive,
        });
    }

    const displayError = error || (userLoadError ? (userFetchError?.response?.data?.message || "Failed to load user") : "");

    const handleChange = (e) => {
        const value = e.target.type === "checkbox"
            ? e.target.checked
            : e.target.value;
        setForm({ ...form, [e.target.name]: value });
        setFieldErrors((prev) => ({
            ...prev,
            [e.target.name]: "",
            ...(e.target.name === "role" && value === "SuperAdmin" ? { hotel: "" } : {}),
        }));
        setError("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        const nextErrors = validateUserForm(form, { isEdit: true });
        setFieldErrors(nextErrors);
        if (Object.keys(nextErrors).length) return;

        setLoading(true);
        try {
            const payload = { ...form };
            // Don't send empty password
            if (!payload.password) delete payload.password;
            const res = await API.put(`/users/${id}`, payload);
            queryClient.setQueryData(usersKeys.detail(id), res.data);
            queryClient.invalidateQueries({ queryKey: usersKeys.all });
            queryClient.invalidateQueries({ queryKey: hotelsKeys.all });
            navigate("/users");
        } catch (err) {
            setError(err.response?.data?.message || "Failed to update user");
        } finally {
            setLoading(false);
        }
    };

    const getRoleColor = (role) => {
        const colors = {
            SuperAdmin: "#6d6875",
            Manager: "#4361ee",
            Receptionist: "#2a9d8f",
            Accountant: "#f4a261",
        };
        return colors[role] || "#666";
    };

    return (
        <div className="form-page">
            <div className="form-card">
                <h2 className="form-title">Edit User</h2>
                <p className="form-subtitle">Update staff account details</p>

                {displayError && <div className="form-alert-error">{displayError}</div>}

                <form onSubmit={handleSubmit} noValidate>
                    <div className="form-group">
                        <label className="form-label">Full Name *</label>
                        <input
                            name="name"
                            value={form.name}
                            onChange={handleChange}
                            className={fieldErrors.name ? "input input-error" : "input"}
                            pattern="^[a-zA-Z\s]+$"
                            title="Name can only contain letters and spaces"
                            aria-invalid={Boolean(fieldErrors.name)}
                            required
                        />
                        <FieldError message={fieldErrors.name} />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Email Address *</label>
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

                    <div className="form-group">
                        <label className="form-label">
                            New Password
                            <span className="form-optional"> (leave blank to keep current)</span>
                        </label>
                        <div className="form-password-wrap">
                            <input
                                name="password"
                                type={showPassword ? "text" : "password"}
                                value={form.password}
                                onChange={handleChange}
                                className={fieldErrors.password ? "input input-error" : "input"}
                                
                                placeholder="Leave blank to keep current password"
                                minLength={form.password ? 8 : 0}
                                aria-invalid={Boolean(fieldErrors.password)}
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="form-eye-btn"
                                aria-label={showPassword ? "Hide password" : "Show password"}
                            >
                                {showPassword ? "Hide" : "Show"}
                            </button>
                        </div>
                        <FieldError message={fieldErrors.password} />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Phone</label>
                        <input
                            name="phone"
                            value={form.phone}
                            onChange={handleChange}
                            className="input"
                            placeholder="e.g. 9800000000"
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Role *</label>
                        {form.role === "SuperAdmin" ? (
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "10px 14px", borderRadius: "6px", border: "1px solid #ccc", backgroundColor: "#f5f5f5", fontSize: "15px", color: "#666" }}>
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#999" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>
                                Super Admin
                            </div>
                        ) : (
                            <select
                                name="role"
                                value={form.role}
                                onChange={handleChange}
                                className={fieldErrors.role ? "select input-error" : "select"}
                                aria-invalid={Boolean(fieldErrors.role)}
                            >
                                <option value="Manager">Manager</option>
                                <option value="Receptionist">Receptionist</option>
                                <option value="Accountant">Accountant</option>
                            </select>
                        )}
                        <div className="form-role-hint" style={{ borderLeft: `3px solid ${getRoleColor(form.role)}` }}>
                            {form.role === "SuperAdmin" && "Full system access — manages all hotels and users"}
                            {form.role === "Manager" && "Manages assigned hotel — rooms, guests, bookings, reports"}
                            {form.role === "Receptionist" && "Handles bookings, check in/out, invoices and payments"}
                            {form.role === "Accountant" && "View only access to invoices and payment records"}
                        </div>
                        <FieldError message={fieldErrors.role} />
                    </div>

                    {/* Hotel assignment — hide for SuperAdmin */}
                    {form.role !== "SuperAdmin" && (
                        <div className="form-group">
                            <label className="form-label">Assigned Hotel *</label>
                            <select
                                name="hotel"
                                value={form.hotel}
                                onChange={handleChange}
                                className={fieldErrors.hotel ? "select input-error" : "select"}
                                aria-invalid={Boolean(fieldErrors.hotel)}
                                required
                            >
                                <option value="">Select Hotel</option>
                                {hotels.map((hotel) => (
                                    <option key={hotel._id} value={hotel._id}>
                                        {hotel.name} — {hotel.city}
                                    </option>
                                ))}
                            </select>
                            <FieldError message={fieldErrors.hotel} />
                        </div>
                    )}

                    {form.role === "SuperAdmin" && (
                        <div className="form-note">
                            Super Admin has access to all hotels — no hotel assignment needed
                        </div>
                    )}

                    {/* Active Status Toggle — locked for SuperAdmin */}
                    <div className="form-group">
                        <label className="form-label">Account Status</label>
                        <div className="form-status-row">
                            {form.role === "SuperAdmin" ? (
                                <span style={{
                                    padding: "4px 10px", borderRadius: "20px", fontSize: "12px", fontWeight: "500",
                                    backgroundColor: form.isActive ? "#d4edda" : "#f8d7da",
                                    color: form.isActive ? "#155724" : "#721c24",
                                }}>
                                    {form.isActive ? "Active" : "Inactive"}
                                </span>
                            ) : (
                                <label className="form-status-toggle">
                                    <input
                                        type="checkbox"
                                        name="isActive"
                                        checked={form.isActive}
                                        onChange={handleChange}
                                        
                                    />
                                    <span style={{
                                        padding: "4px 10px", borderRadius: "20px", fontSize: "12px", fontWeight: "500",
                                        backgroundColor: form.isActive ? "#d4edda" : "#f8d7da",
                                        color: form.isActive ? "#155724" : "#721c24",
                                    }}>
                                        {form.isActive ? "Active" : "Inactive"}
                                    </span>
                                </label>
                            )}
                            <span className="form-status-hint">
                                {form.role === "SuperAdmin"
                                    ? "Super Admin accounts cannot be deactivated"
                                    : form.isActive
                                        ? "User can log in and access the system"
                                        : "User cannot log in — account is deactivated"}
                            </span>
                        </div>
                    </div>

                    <div className="form-actions">
                        <button
                            type="button"
                            onClick={() => navigate("/users")}
                            className="btn btn-cancel"
                            
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="btn btn-primary btn-md"
                            disabled={loading || userLoading || !userData}
                        >
                            {loading ? "Updating..." : "Update User"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};


export default EditUser;