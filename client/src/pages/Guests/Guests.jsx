import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useGuests, guestsKeys } from "../../hooks/useGuests";
import { useScopedPage } from "../../hooks/useScopedPage";
import { useHotelContext } from "../../context/HotelScopeContext";
import API from "../../api/axios";
import TableSkeleton from "../../components/TableSkeleton";
import EmptyState from "../../components/EmptyState";
import ErrorState from "../../components/ErrorState";
import FieldError from "../../components/FieldError";

const Guests = () => {
    const [search, setSearch] = useState("");
    const [actionError, setActionError] = useState("");
    const [deleteTarget, setDeleteTarget] = useState(null);
    const { selectedHotelId } = useHotelContext();
    const [currentPage, setCurrentPage] = useScopedPage({ hotelId: selectedHotelId, search });
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { data, isLoading, isError, error, refetch } = useGuests(currentPage, search, selectedHotelId);

    const guests = data?.guests || [];
    const totalPages = data?.totalPages || 1;

    const handleDelete = async (id) => {
        setActionError("");
        setDeleteTarget(null);
        try {
            await API.delete(`/guests/${id}`);
            queryClient.invalidateQueries({ queryKey: guestsKeys.all });
        } catch (err) {
            setActionError(err.response?.data?.message || "Failed to delete guest");
        }
    };

    if (isLoading) return (
        <TableSkeleton
            rows={4}
            columns={5}
            columnWidths={["22%", "25%", "18%", "15%", "15%"]}
            titleWidth={140}
            toolbarWidths={["300px", "120px"]}
        />
    );
    if (isError) return <ErrorState error={error} onRetry={() => refetch()} message="Failed to load guests" />;

    return (
        <div className="page-container">
            <div className="page-header">
                <div>
                    <div className="page-header-title">Guests</div>
                    <div className="page-header-sub">View and manage guest profiles</div>
                </div>
                <button onClick={() => navigate("/guests/add")} className="btn btn-primary btn-lg">
                    + Add Guest
                </button>
            </div>

            <div className="page-toolbar">
                <div className="page-toolbar-left">
                    <input
                        type="text"
                        placeholder="Search by name, email or phone..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="input"
                        style={{ minWidth: "280px" }}
                    />
                </div>
            </div>

            <FieldError message={actionError} />

            {guests.length === 0 ? (
                <EmptyState
                    variant="guest"
                    title="No guests found"
                    hint="Try adjusting your search"
                    onResetPage={currentPage > 1 ? () => setCurrentPage(1) : undefined}
                />
            ) : (
                <>
                    <div className="page-table-wrap">
                        <table className="page-table table-hover">
                            <thead>
                                <tr>
                                    <th>Name</th>
                                    <th>Email</th>
                                    <th>Phone</th>
                                    <th>ID Proof</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {guests.map((guest) => (
                                    <tr key={guest._id}>
                                        <td>{guest.name}</td>
                                        <td>{guest.email}</td>
                                        <td>{guest.phone}</td>
                                        <td>{guest.idProof}</td>
                                        <td>
                                            <button onClick={() => navigate(`/guests/edit/${guest._id}`)} className="btn-icon" title="Edit">
                                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                                            </button>
                                            <button onClick={() => setDeleteTarget(guest)} className="btn-icon btn-icon-danger" title="Delete" style={{ marginLeft: "6px" }}>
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
                        <h3 style={{ fontSize: "20px", color: "#1a1a2e", marginBottom: "12px" }}>Delete Guest</h3>
                        <p style={{ fontSize: "15px", color: "#333", marginBottom: "24px" }}>
                            Are you sure you want to delete <strong>{deleteTarget.name}</strong>?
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

export default Guests;
