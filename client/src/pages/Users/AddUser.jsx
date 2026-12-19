import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useAllHotels, hotelsKeys } from "../../hooks/useHotels";
import { usersKeys } from "../../hooks/useUsers";
import FieldError from "../../components/FieldError";
import API from "../../api/axios";
import { validateUserForm } from "../../utils/formValidation";

const AddUser = () => {
    const [form, setForm] = useState({
        name: "",
        email: "",
        password: "",
        role: "Receptionist",
        hotel: "",
        phone: "",
    });
    const [error, setError] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const { data: hotelsData } = useAllHotels();
    const hotels = hotelsData?.hotels || [];

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
        setFieldErrors((prev) => ({
            ...prev,
            [e.target.name]: "",
            ...(e.target.name === "role" && e.target.value === "SuperAdmin" ? { hotel: "" } : {}),
        }));
        setError("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        const nextErrors = validateUserForm(form);
        setFieldErrors(nextErrors);
        if (Object.keys(nextErrors).length) return;

        setLoading(true);
        try {
            await API.post("/users", form);
            queryClient.invalidateQueries({ queryKey: usersKeys.all });
            queryClient.invalidateQueries({ queryKey: hotelsKeys.all });
            navigate("/users");
        } catch (err) {
            setError(err.response?.data?.message || "Failed to add user");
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
                <h2 className="form-title">Add New User</h2>
                <p className="form-subtitle">Create a new staff account</p>

                {error && <div className="form-alert-error">{error}</div>}

                <form onSubmit={handleSubmit} noValidate>
                    <div className="form-group">
                        <label className="form-label">Full Name *</label>
                        <input
                            name="name"
                            value={form.name}
                            onChange={handleChange}
                            className={fieldErrors.name ? "input input-error" : "input"}
                            placeholder="e.g. Ram Sharma"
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
                            placeholder="e.g. ram@hotel.com"
                            aria-invalid={Boolean(fieldErrors.email)}
                            required
                        />
                        <FieldError message={fieldErrors.email} />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Password *</label>
                        <div className="form-password-wrap">
                            <input
                                name="password"
                                type={showPassword ? "text" : "password"}
                                value={form.password}
                                onChange={handleChange}
                                className={fieldErrors.password ? "input input-error" : "input"}
                                
                                placeholder="Minimum 8 characters"
                                minLength={8}
                                aria-invalid={Boolean(fieldErrors.password)}
                                required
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
                            <option value="SuperAdmin">Super Admin</option>
                        </select>

                        {/* Role description */}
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
                            <label className="form-label">Assign Hotel *</label>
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
                            disabled={loading}
                        >
                            {loading ? "Adding..." : "Add User"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};


export default AddUser;