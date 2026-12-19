import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useInvoices } from "../../hooks/useInvoices";
import { useScopedPage } from "../../hooks/useScopedPage";
import { useHotelContext } from "../../context/HotelScopeContext";
import TableSkeleton from "../../components/TableSkeleton";
import EmptyState from "../../components/EmptyState";
import ErrorState from "../../components/ErrorState";

const Invoices = () => {
    const [search, setSearch] = useState("");
    const { selectedHotelId } = useHotelContext();
    const [currentPage, setCurrentPage] = useScopedPage({ hotelId: selectedHotelId, search });
    const navigate = useNavigate();
    const { data, isLoading, isError, error, refetch } = useInvoices(currentPage, search, selectedHotelId);

    const invoices = data?.invoices || [];
    const totalPages = data?.totalPages || 1;

    if (isLoading) return (
        <TableSkeleton
            rows={4}
            columns={9}
            columnWidths={["14%", "12%", "12%", "12%", "12%", "6%", "14%", "14%", "10%"]}
            titleWidth={140}
            toolbarWidths={["240px"]}
        />
    );
    if (isError) return <ErrorState error={error} onRetry={() => refetch()} message="Failed to load invoices" />;

    return (
        <div className="page-container">
            <div className="page-header">
                <div>
                    <div className="page-header-title">Invoices</div>
                    <div className="page-header-sub">View all generated invoices</div>
                </div>
            </div>

            <div className="page-toolbar">
                <div className="page-toolbar-left">
                    <input
                        type="text"
                        placeholder="Search by guest name or room..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="input"
                        style={{ minWidth: "240px" }}
                    />
                </div>
            </div>

            {invoices.length === 0 ? (
                <EmptyState
                    variant="invoice"
                    title="No invoices found"
                    hint="Generate one from the Bookings page"
                    onResetPage={currentPage > 1 ? () => setCurrentPage(1) : undefined}
                />
            ) : (
                <>
                    <div className="page-table-wrap">
                        <table className="page-table table-hover">
                            <thead>
                                <tr>
                                    <th>Invoice #</th>
                                    <th>Guest</th>
                                    <th>Room</th>
                                    <th>Check In</th>
                                    <th>Check Out</th>
                                    <th>Days</th>
                                    <th>Total Amount</th>
                                    <th>Invoice Date</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {invoices.map((invoice) => (
                                    <tr key={invoice._id}>
                                        <td>{invoice.invoiceNumber || "—"}</td>
                                        <td>{invoice.guestName}</td>
                                        <td>{invoice.roomNumber}</td>
                                        <td>{new Date(invoice.checkIn).toLocaleDateString()}</td>
                                        <td>{new Date(invoice.checkOut).toLocaleDateString()}</td>
                                        <td>{invoice.days}</td>
                                        <td>Rs. {invoice.totalAmount?.toLocaleString()}</td>
                                        <td>{new Date(invoice.invoiceDate).toLocaleDateString()}</td>
                                        <td>
                                            <button onClick={() => navigate(`/invoices/${invoice.booking}`)} className="btn-icon" title="View">
                                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {totalPages > 1 && (
                        <div className="page-pagination">
                            <span className="page-page-info">Showing page {currentPage} of {totalPages}</span>
                            <div className="page-pg-ctrls">
                                <button onClick={() => setCurrentPage(currentPage - 1)} disabled={currentPage === 1} className="btn btn-primary">← Previous</button>
                                <button onClick={() => setCurrentPage(currentPage + 1)} disabled={currentPage === totalPages} className="btn btn-primary">Next →</button>
                            </div>
                        </div>
                    )}
                </>
            )}
        </div>
    );
};

export default Invoices;
