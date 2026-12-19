import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useBookings, bookingsKeys } from "../../hooks/useBookings";
import { roomsKeys } from "../../hooks/useRooms";
import { dashboardKeys } from "../../hooks/useDashboardStats";
import { useScopedPage } from "../../hooks/useScopedPage";
import { useHotelContext } from "../../context/HotelScopeContext";
import API from "../../api/axios";
import TableSkeleton from "../../components/TableSkeleton";
import EmptyState from "../../components/EmptyState";
import ErrorState from "../../components/ErrorState";
import FieldError from "../../components/FieldError";

const getStatusColor = (status) => {
    switch (status) {
        case "Booked": return { bg: "#d4edda", color: "#155724" };
        case "CheckedIn": return { bg: "#cce5ff", color: "#004085" };
        case "CheckedOut": return { bg: "#e2e3e5", color: "#383d41" };
        case "Cancelled": return { bg: "#f8d7da", color: "#721c24" };
        default: return { bg: "#e2e3e5", color: "#383d41" };
    }
};

const Bookings = () => {
    const [status, setStatus] = useState("");
    const [actionError, setActionError] = useState("");
    const [confirmAction, setConfirmAction] = useState(null);
    const { selectedHotelId } = useHotelContext();
    const [currentPage, setCurrentPage] = useScopedPage({ hotelId: selectedHotelId, status });
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { data, isLoading, isError, error, refetch } = useBookings(currentPage, status, selectedHotelId);

    const bookings = data?.bookings || [];
    const totalPages = data?.totalPages || 1;

    const handleStatusUpdate = async (id, newStatus) => {
        setActionError("");
        try {
            await API.patch(`/bookings/${id}/status`, { status: newStatus });
            queryClient.invalidateQueries({ queryKey: bookingsKeys.all });
            queryClient.invalidateQueries({ queryKey: roomsKeys.all });
            queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
        } catch (err) {
            setActionError(err.response?.data?.message || "Failed to update status");
        }
    };

    const handleDelete = async (id) => {
        setActionError("");
        try {
            await API.delete(`/bookings/${id}`);
            queryClient.invalidateQueries({ queryKey: bookingsKeys.all });
            queryClient.invalidateQueries({ queryKey: roomsKeys.all });
            queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
        } catch (err) {
            setActionError(err.response?.data?.message || "Failed to delete booking");
        }
    };

    const confirmBookingAction = async () => {
        const { type, booking } = confirmAction;
        setConfirmAction(null);
        if (type === "cancel") await handleStatusUpdate(booking._id, "Cancelled");
        else await handleDelete(booking._id);
    };

    const handleInvoice = (bookingId) => {
        navigate(`/invoices/${bookingId}`);
    };

    if (isLoading) return (
        <TableSkeleton
            rows={5}
            columns={8}
            columnWidths={["14%", "10%", "12%", "12%", "6%", "14%", "10%", "18%"]}
            titleWidth={160}
            toolbarWidths={["180px", "120px"]}
        />
    );
    if (isError) return <ErrorState error={error} onRetry={() => refetch()} message="Failed to load bookings" />;

    return (
        <div className="page-container">
            <div className="page-header">
                <div>
                    <div className="page-header-title">Bookings</div>
                    <div className="page-header-sub">Manage reservations and check-ins</div>
                </div>
                <button onClick={() => navigate("/bookings/add")} className="btn btn-primary btn-lg">
                    + Add Booking
                </button>
            </div>

            <div className="page-toolbar">
                <div className="page-toolbar-left">
                    <select value={status} onChange={(e) => setStatus(e.target.value)} className="select" style={{ minWidth: "160px" }}>
                        <option value="">All Status</option>
                        <option value="Booked">Booked</option>
                        <option value="CheckedIn">Checked In</option>
                        <option value="CheckedOut">Checked Out</option>
                        <option value="Cancelled">Cancelled</option>
                    </select>
                </div>
            </div>

            <FieldError message={actionError} />

            {bookings.length === 0 ? (
                <EmptyState
                    variant="booking"
                    title="No bookings found"
                    hint="Create a new booking to get started"
                    onResetPage={currentPage > 1 ? () => setCurrentPage(1) : undefined}
                />
            ) : (
                <>
                    <div className="page-table-wrap">
                        <table className="page-table table-hover">
                            <thead>
                                <tr>
                                    <th>Guest</th>
                                    <th>Room</th>
                                    <th>Check In</th>
                                    <th>Check Out</th>
                                    <th>Days</th>
                                    <th>Total</th>
                                    <th>Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {bookings.map((booking) => {
                                    const sc = getStatusColor(booking.status);
                                    return (
                                        <tr key={booking._id}>
                                            <td>{booking.guest?.name}</td>
                                            <td>{booking.room?.roomNumber}</td>
                                            <td>{new Date(booking.checkIn).toLocaleDateString()}</td>
                                            <td>{new Date(booking.checkOut).toLocaleDateString()}</td>
                                            <td>{booking.days}</td>
                                            <td>Rs. {booking.totalAmount?.toLocaleString()}</td>
                                            <td>
                                                <span className="badge" style={{ backgroundColor: sc.bg, color: sc.color }}>
                                                    {booking.status}
                                                </span>
                                            </td>
                                            <td>
                                                {booking.status === "Booked" && (
                                                    <>
                                                        <button onClick={() => handleStatusUpdate(booking._id, "CheckedIn")} className="btn-icon" title="Check In">
                                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg>
                                                        </button>
                                                        <button onClick={() => setConfirmAction({ type: "cancel", booking })} className="btn-icon btn-icon-danger" title="Cancel" style={{ marginLeft: "4px" }}>
                                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
                                                        </button>
                                                    </>
                                                )}
                                                {booking.status === "CheckedIn" && (
                                                    <button onClick={() => handleStatusUpdate(booking._id, "CheckedOut")} className="btn-icon" title="Check Out" style={{ marginLeft: "4px" }}>
                                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                                                    </button>
                                                )}
                                                <button onClick={() => handleInvoice(booking._id)} className="btn-icon" title="Invoice" style={{ marginLeft: "4px" }}>
                                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
                                                </button>
                                                <button onClick={() => setConfirmAction({ type: "delete", booking })} className="btn-icon btn-icon-danger" title="Delete" style={{ marginLeft: "4px" }}>
                                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    <div className="page-pagination">
                        <span className="page-page-info">Showing page {currentPage} of {totalPages}</span>
                        <div className="page-pg-ctrls">
                            <button
                                                    onClick={() => setCurrentPage(currentPage - 1)}
                                disabled={currentPage === 1}
                                className="btn btn-primary"
                            >
                                ← Previous
                            </button>
                            <button
                                                    onClick={() => setCurrentPage(currentPage + 1)}
                                disabled={currentPage === totalPages}
                                className="btn btn-primary"
                            >
                                Next →
                            </button>
                        </div>
                    </div>
                </>
            )}

            {confirmAction && (
                <div className="overlay">
                    <div style={{ backgroundColor: "#fff", padding: "32px", borderRadius: "12px", boxShadow: "0 4px 20px rgba(0,0,0,0.15)", width: "100%", maxWidth: "420px", textAlign: "center" }}>
                        <h3 style={{ fontSize: "20px", color: "#1a1a2e", marginBottom: "12px" }}>
                            {confirmAction.type === "cancel" ? "Cancel Booking" : "Delete Booking"}
                        </h3>
                        <p style={{ fontSize: "15px", color: "#333", marginBottom: "24px" }}>
                            {confirmAction.type === "cancel"
                                ? "Are you sure you want to cancel this booking?"
                                : "Are you sure you want to delete this booking?"}
                        </p>
                        <div style={{ display: "flex", gap: "12px" }}>
                            <button onClick={() => setConfirmAction(null)} className="btn btn-cancel" style={{ flex: 1, padding: "10px", fontSize: "15px" }}>Cancel</button>
                            <button onClick={confirmBookingAction} className="btn btn-danger" style={{ flex: 1, padding: "10px", fontSize: "15px" }}>
                                {confirmAction.type === "cancel" ? "Confirm Cancellation" : "Delete"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Bookings;
