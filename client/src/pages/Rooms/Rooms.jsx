import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useRooms, roomsKeys } from "../../hooks/useRooms";
import { useScopedPage } from "../../hooks/useScopedPage";
import { useHotelContext } from "../../context/HotelScopeContext";
import API from "../../api/axios";
import TableSkeleton from "../../components/TableSkeleton";
import EmptyState from "../../components/EmptyState";
import ErrorState from "../../components/ErrorState";
import FieldError from "../../components/FieldError";

const Rooms = () => {
    const [search, setSearch] = useState("");
    const [roomType, setRoomType] = useState("");
    const [status, setStatus] = useState("");
    const [actionError, setActionError] = useState("");
    const [deleteTarget, setDeleteTarget] = useState(null);
    const { selectedHotelId } = useHotelContext();
    const [currentPage, setCurrentPage] = useScopedPage({ hotelId: selectedHotelId, search, roomType, status });
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { data, isLoading, isError, error, refetch } = useRooms(currentPage, search, roomType, status, selectedHotelId);

    const rooms = data?.rooms || [];
    const totalPages = data?.totalPages || 1;

    const handleDelete = async (id) => {
        setActionError("");
        setDeleteTarget(null);
        try {
            await API.delete(`/rooms/${id}`);
            queryClient.invalidateQueries({ queryKey: roomsKeys.all });
        } catch (err) {
            setActionError(err.response?.data?.message || "Failed to delete room");
        }
    };

    if (isLoading) return (
        <TableSkeleton
            rows={5}
            columns={5}
            columnWidths={["15%", "15%", "20%", "15%", "25%"]}
            titleWidth={160}
            toolbarWidths={["220px", "120px"]}
        />
    );
    if (isError) return <ErrorState error={error} onRetry={() => refetch()} message="Failed to load rooms" />;

    return (
        <div className="page-container">
            <div className="page-header">
                <div>
                    <div className="page-header-title">Rooms</div>
                    <div className="page-header-sub">Manage all room inventory</div>
                </div>
                <button onClick={() => navigate("/rooms/add")} className="btn btn-primary btn-lg">
                    + Add Room
                </button>
            </div>

            <div className="page-toolbar">
                <div className="page-toolbar-left">
                    <input
                        type="text"
                        placeholder="Search by room number..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="input"
                        style={{ minWidth: "200px" }}
                    />
                    <select value={roomType} onChange={(e) => setRoomType(e.target.value)} className="select" style={{ minWidth: "130px" }}>
                        <option value="">All Types</option>
                        <option value="Standard">Standard</option>
                        <option value="Deluxe">Deluxe</option>
                        <option value="Suite">Suite</option>
                    </select>
                    <select value={status} onChange={(e) => setStatus(e.target.value)} className="select" style={{ minWidth: "130px" }}>
                        <option value="">All Status</option>
                        <option value="Available">Available</option>
                        <option value="Occupied">Occupied</option>
                    </select>
                </div>
            </div>

            <FieldError message={actionError} />

            {rooms.length === 0 ? (
                <EmptyState
                    variant="room"
                    title="No rooms found"
                    hint="Try adjusting your search or filters"
                    onResetPage={currentPage > 1 ? () => setCurrentPage(1) : undefined}
                />
            ) : (
                <>
                    <div className="page-table-wrap">
                        <table className="page-table table-hover">
                            <thead>
                                <tr>
                                    <th>Room No</th>
                                    <th>Type</th>
                                    <th>Price/Night</th>
                                    <th>Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {rooms.map((room) => (
                                    <tr key={room._id}>
                                        <td>{room.roomNumber}</td>
                                        <td>{room.roomType}</td>
                                        <td>Rs. {room.pricePerNight.toLocaleString()}</td>
                                        <td>
                                            <span className="badge" style={{
                                                backgroundColor: room.status === "Available" ? "#d4edda" : "#f8d7da",
                                                color: room.status === "Available" ? "#155724" : "#721c24",
                                            }}>
                                                {room.status}
                                            </span>
                                        </td>
                                        <td>
                                            <button onClick={() => navigate(`/rooms/edit/${room._id}`)} className="btn-icon" title="Edit">
                                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                                            </button>
                                            <button onClick={() => setDeleteTarget(room)} className="btn-icon btn-icon-danger" title="Delete" style={{ marginLeft: "6px" }}>
                                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                                            </button>
                                        </td>
                                    </tr>
                                ))}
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

            {deleteTarget && (
                <div className="overlay">
                    <div style={{ backgroundColor: "#fff", padding: "32px", borderRadius: "12px", boxShadow: "0 4px 20px rgba(0,0,0,0.15)", width: "100%", maxWidth: "420px", textAlign: "center" }}>
                        <h3 style={{ fontSize: "20px", color: "#1a1a2e", marginBottom: "12px" }}>Delete Room</h3>
                        <p style={{ fontSize: "15px", color: "#333", marginBottom: "24px" }}>
                            Are you sure you want to delete room <strong>{deleteTarget.roomNumber}</strong>?
                        </p>
                        <div style={{ display: "flex", gap: "12px" }}>
                            <button onClick={() => setDeleteTarget(null)} className="btn btn-cancel" style={{ flex: 1, padding: "10px", fontSize: "15px" }}>Cancel</button>
                            <button onClick={() => handleDelete(deleteTarget._id)} className="btn btn-danger" style={{ flex: 1, padding: "10px", fontSize: "15px" }}>Delete</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Rooms;
