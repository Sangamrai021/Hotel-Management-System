import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, keepPreviousData, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../context/AuthContext";
import { useHotelContext } from "../../context/HotelScopeContext";
import { useScopedPage } from "../../hooks/useScopedPage";
import { paymentsKeys, usePaymentSummary } from "../../hooks/usePayments";
import { invoicesKeys } from "../../hooks/useInvoices";
import { dashboardKeys } from "../../hooks/useDashboardStats";
import API from "../../api/axios";
import { PAGE_SIZE } from "../../config/constants";
import TableSkeleton from "../../components/TableSkeleton";
import EmptyState from "../../components/EmptyState";
import ErrorState from "../../components/ErrorState";
import FieldError from "../../components/FieldError";

const QR_BASE = "https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=";

const buildQrPayload = (invoice) => {
    const amount = Number(invoice?.totalAmount || 0);
    const parts = [
        "HMS Payment",
        invoice?.hotel?.name ? `Hotel: ${invoice.hotel.name}` : null,
        invoice?.invoiceNumber ? `Invoice: ${invoice.invoiceNumber}` : null,
        invoice?.guestName ? `Guest: ${invoice.guestName}` : null,
        `Amount: Rs ${amount}`,
    ].filter(Boolean);
    return parts.join(" | ");
};

const Payments = () => {
    const [activeTab, setActiveTab] = useState("pending");
    const [paymentModal, setPaymentModal] = useState({ show: false, invoice: null });
    const [paymentForm, setPaymentForm] = useState({ method: "Cash", transactionId: "" });
    const [paymentLoading, setPaymentLoading] = useState(false);
    const [paymentSuccess, setPaymentSuccess] = useState(null);
    const [paymentError, setPaymentError] = useState("");
    const { user } = useAuth();
    const { selectedHotelId } = useHotelContext();
    const [currentPage, setCurrentPage] = useScopedPage({ hotelId: selectedHotelId, activeTab });
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const paymentStatus = activeTab === "pending" ? "Pending" : activeTab === "collected" ? "Paid" : undefined;

    const {
        data: invoicesData,
        isLoading: invoicesLoading,
        isError: invoicesIsError,
        error: invoicesError,
        refetch: refetchInvoices,
    } = useQuery({
        queryKey: ["invoices", "payments", { paymentStatus, page: currentPage, hotelId: selectedHotelId }],
        queryFn: () => API.get("/invoices", {
            params: { paymentStatus, page: currentPage, limit: PAGE_SIZE, hotelId: selectedHotelId || undefined },
        }).then(r => r.data),
        placeholderData: keepPreviousData,
    });

    const {
        data: summary,
        isLoading: summaryLoading,
        isError: summaryIsError,
        error: summaryError,
        refetch: refetchSummary,
    } = usePaymentSummary(selectedHotelId);

    const invoices = invoicesData?.invoices || [];
    const totalPages = invoicesData?.totalPages || 1;
    const loading = invoicesLoading || summaryLoading;

    const invalidatePaymentData = () => {
        queryClient.invalidateQueries({ queryKey: invoicesKeys.all });
        queryClient.invalidateQueries({ queryKey: paymentsKeys.all });
        queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    };

    const handleCollectPayment = async () => {
        const transactionId = paymentForm.transactionId.trim();
        if (paymentForm.method === "Barcode" && !transactionId) {
            setPaymentError("Transaction ID is required (prototype: enter any value)");
            return;
        }

        setPaymentError("");
        setPaymentLoading(true);
        try {
            const res = await API.post("/payments/collect", {
                invoiceId: paymentModal.invoice._id,
                method: paymentForm.method,
                transactionId: paymentForm.method === "Barcode" ? transactionId : null,
            });
            setPaymentSuccess(res.data);
            invalidatePaymentData();
        } catch (err) {
            setPaymentError(err.response?.data?.message || "Failed to collect payment");
        } finally {
            setPaymentLoading(false);
        }
    };

    const handleVerify = async (invoice) => {
        setPaymentError("");
        setPaymentLoading(true);
        try {
            const res = await API.patch(`/payments/invoice/${invoice._id}/verify`);
            setPaymentSuccess(res.data);
            invalidatePaymentData();
        } catch (err) {
            setPaymentError(err.response?.data?.message || "Failed to verify payment");
        } finally {
            setPaymentLoading(false);
        }
    };

    const openCollectModal = (invoice) => {
        setPaymentModal({ show: true, invoice });
        setPaymentForm({ method: "Cash", transactionId: "" });
        setPaymentSuccess(null);
        setPaymentError("");
    };

    const openVerifyModal = (invoice) => {
        setPaymentModal({ show: true, invoice, mode: "verify" });
        setPaymentForm({ method: "Barcode", transactionId: invoice.transactionId || "" });
        setPaymentSuccess(null);
        setPaymentError("");
    };

    const closeModal = () => {
        setPaymentModal({ show: false, invoice: null });
        setPaymentSuccess(null);
        setPaymentError("");
        setPaymentLoading(false);
    };

    const canCollectPayment = ["SuperAdmin", "Manager", "Receptionist"].includes(user?.role);

    const getMethodIcon = (method) => {
        switch (method) {
            case "Cash": return "Rs";
            case "Barcode": return "QR";
            default: return "•";
        }
    };

    const isPendingVerification = (invoice) =>
        invoice.paymentStatus === "Pending" && invoice.paymentMethod === "Barcode" && !!invoice.transactionId;

    if (loading) return (
        <TableSkeleton
            rows={4}
            columns={8}
            columnWidths={["16%", "12%", "12%", "16%", "10%", "14%", "10%", "10%"]}
            titleWidth={200}
            cardCount={4}
        />
    );
    if (invoicesIsError || summaryIsError) return (
        <ErrorState
            error={invoicesIsError ? invoicesError : summaryError}
            onRetry={() => {
                if (invoicesIsError) refetchInvoices();
                if (summaryIsError) refetchSummary();
            }}
            message="Failed to load payments"
        />
    );

    const qrPayload = buildQrPayload(paymentModal.invoice || {});

    return (
        <div className="page-container">
            <div className="page-header">
                <div>
                    <div className="page-header-title">Payment Collection</div>
                    <div className="page-header-sub">Collect and verify guest payments</div>
                </div>
            </div>

            {summary && (
                <div style={styles.grid}>
                    <div style={{ ...styles.card, borderTop: "4px solid #6d6875" }}>
                        <div style={styles.cardValue}>
                            Rs. {summary.revenueThisMonth?.toLocaleString() || 0}
                        </div>
                        <div style={styles.cardLabel}>Revenue This Month</div>
                    </div>
                    <div style={{ ...styles.card, borderTop: "4px solid #2a9d8f" }}>
                        <div style={styles.cardValue}>
                            Rs. {summary.revenueToday?.toLocaleString() || 0}
                        </div>
                        <div style={styles.cardLabel}>Collected Today</div>
                    </div>
                    <div style={{ ...styles.card, borderTop: "4px solid #e63946" }}>
                        <div style={styles.cardValue}>{summary.pendingInvoices || 0}</div>
                        <div style={styles.cardLabel}>Pending Payments</div>
                    </div>
                    <div style={{ ...styles.card, borderTop: "4px solid #4361ee" }}>
                        <div style={styles.cardValue}>{summary.todayPaymentCount || 0}</div>
                        <div style={styles.cardLabel}>Collections Today</div>
                    </div>
                </div>
            )}

            <div className="page-tabs">
                {["pending", "collected", "all"].map((tab) => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={`tab-btn${activeTab === tab ? " tab-btn-active" : ""}`}
                    >
                        {tab === "pending" && `Pending (${summary?.pendingInvoices || 0})`}
                        {tab === "collected" && "Collected"}
                        {tab === "all" && "All"}
                    </button>
                ))}
            </div>

            {invoices.length === 0 ? (
                <EmptyState
                    variant="payment"
                    title={activeTab === "pending" ? "No pending payments" : "No payments found"}
                    hint={activeTab === "pending" ? "All invoices are paid!" : "Payments appear here once collected"}
                    onResetPage={currentPage > 1 ? () => setCurrentPage(1) : undefined}
                />
            ) : (
                <>
                    <table className="table-hover" style={styles.table}>
                        <thead>
                            <tr style={styles.thead}>
                                <th style={styles.th}>#</th>
                                <th style={styles.th}>Guest</th>
                                <th style={styles.th}>Room</th>
                                <th style={styles.th}>Invoice</th>
                                <th style={styles.th}>Amount</th>
                                <th style={styles.th}>Method</th>
                                <th style={styles.th}>Status</th>
                                {canCollectPayment && <th style={styles.th}>Action</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {invoices.map((invoice, index) => (
                                <tr key={invoice._id} style={styles.tr}>
                                    <td style={styles.td}>{index + 1}</td>
                                    <td style={styles.td}>
                                        <div style={styles.guestName}>{invoice.guestName}</div>
                                    </td>
                                    <td style={styles.td}>
                                        <div style={styles.roomNumber}>{invoice.roomNumber}</div>
                                        <div style={styles.roomType}>{invoice.roomType}</div>
                                    </td>
                                    <td style={styles.td}>
                                        <div style={styles.invoiceNum}>
                                            {invoice.invoiceNumber || `INV-${invoice._id.slice(-6).toUpperCase()}`}
                                        </div>
                                        <div style={styles.invoiceDate}>
                                            {new Date(invoice.invoiceDate).toLocaleDateString()}
                                        </div>
                                    </td>
                                    <td style={styles.td}>
                                        <div style={styles.amount}>
                                            Rs. {invoice.totalAmount?.toLocaleString()}
                                        </div>
                                    </td>
                                    <td style={styles.td}>
                                        {invoice.paymentMethod
                                            ? `${getMethodIcon(invoice.paymentMethod)} ${invoice.paymentMethod}`
                                            : <span style={{ color: "#999" }}>—</span>}
                                    </td>
                                    <td style={styles.td}>
                                        <span style={{
                                            ...styles.badge,
                                            backgroundColor: invoice.paymentStatus === "Paid" ? "#d4edda" : isPendingVerification(invoice) ? "#e7f1ff" : "#fff3cd",
                                            color: invoice.paymentStatus === "Paid" ? "#155724" : isPendingVerification(invoice) ? "#0c5460" : "#856404",
                                        }}>
                                            {invoice.paymentStatus === "Paid" ? "Paid" : isPendingVerification(invoice) ? "Pending Verification" : "Pending"}
                                        </span>
                                    </td>
                                    {canCollectPayment && (
                                        <td style={styles.td}>
                                            {invoice.paymentStatus === "Pending" && !isPendingVerification(invoice) && (
                                                <button
                                                    onClick={() => openCollectModal(invoice)}
                                                    className="btn-icon"
                                                    title="Collect Payment"
                                                >
                                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/></svg>
                                                </button>
                                            )}
                                            {isPendingVerification(invoice) && (
                                                <button
                                                    onClick={() => openVerifyModal(invoice)}
                                                    className="btn-icon"
                                                    title="Verify & Collect Payment"
                                                >
                                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg>
                                                </button>
                                            )}
                                            {invoice.paymentStatus === "Paid" && (
                                                <button
                                                    onClick={() => navigate(`/invoices/${invoice.booking?._id || invoice.booking}`)}
                                                    className="btn-icon"
                                                    title="View"
                                                >
                                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                                                </button>
                                            )}
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    <div className="page-pagination">
                        <button
                            onClick={() => setCurrentPage(currentPage - 1)}
                            disabled={currentPage === 1}
                            className="btn btn-primary btn-md"
                        >
                            ← Previous
                        </button>
                        <span className="page-pagination-info">
                            Page {currentPage} of {totalPages}
                        </span>
                        <button
                            onClick={() => setCurrentPage(currentPage + 1)}
                            disabled={currentPage === totalPages}
                            className="btn btn-primary btn-md"
                        >
                            Next →
                        </button>
                    </div>
                </>
            )}

            {summary?.methodBreakdown?.length > 0 && (
                <div style={styles.breakdown}>
                    <h3 style={styles.breakdownTitle}>Payment Methods — This Month</h3>
                    <div style={styles.breakdownGrid}>
                        {summary.methodBreakdown.map((item) => (
                            <div key={item._id} style={styles.breakdownCard}>
                                <div style={styles.breakdownIcon}>{getMethodIcon(item._id)}</div>
                                <div style={styles.breakdownMethod}>{item._id}</div>
                                <div style={styles.breakdownAmount}>
                                    Rs. {item.total?.toLocaleString()}
                                </div>
                                <div style={styles.breakdownCount}>{item.count} payments</div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {paymentModal.show && (
                <div className="overlay">
                    <div className="modal-card modal-card-left" style={{ maxWidth: "520px" }}>
                        {paymentSuccess ? (
                            <div style={styles.successContainer}>
                                <div style={{ fontSize: "40px", marginBottom: "10px" }}>{paymentSuccess.payment?.status === "Paid" ? "OK" : "..."}</div>
                                <h3 className="modal-title">
                                    {paymentSuccess.payment?.status === "Paid" ? "Payment Confirmed" : "Payment Pending Verification"}
                                </h3>
                                <p className="payment-success-amount">
                                    Rs. {paymentModal.invoice?.totalAmount?.toLocaleString()}
                                </p>
                                <p className="payment-success-meta">
                                    via {paymentSuccess.payment?.method}
                                </p>
                                {paymentSuccess.payment?.transactionId && (
                                    <p className="payment-success-meta">
                                        Trans ID: {paymentSuccess.payment.transactionId}
                                    </p>
                                )}
                                <button onClick={closeModal} className="btn btn-primary btn-md">Close</button>
                            </div>
                        ) : (
                            <>
                                <h3 className="modal-title">
                                    {paymentModal.mode === "verify" ? "Verify & Collect Payment" : "Collect Payment"}
                                </h3>

                                <div style={styles.modalInfo}>
                                    <div style={styles.modalInfoRow}>
                                        <span style={styles.modalInfoLabel}>Guest</span>
                                        <span style={styles.modalInfoValue}>{paymentModal.invoice?.guestName}</span>
                                    </div>
                                    <div style={styles.modalInfoRow}>
                                        <span style={styles.modalInfoLabel}>Room</span>
                                        <span style={styles.modalInfoValue}>{paymentModal.invoice?.roomNumber}</span>
                                    </div>
                                    <div style={styles.modalInfoRow}>
                                        <span style={styles.modalInfoLabel}>Amount</span>
                                        <span style={styles.modalAmount}>Rs. {paymentModal.invoice?.totalAmount?.toLocaleString()}</span>
                                    </div>
                                </div>

                                {paymentModal.mode !== "verify" && (
                                    <>
                                        <div style={styles.methodLabel}>Payment Method</div>
                                        <div style={styles.methodCards}>
                                            {["Cash", "Barcode"].map((method) => (
                                                <div
                                                    key={method}
                                                    onClick={() => { setPaymentForm({ method, transactionId: "" }); setPaymentError(""); }}
                                                    style={{
                                                        ...styles.methodCard,
                                                        border: paymentForm.method === method ? "2px solid #4361ee" : "2px solid #e0e0e0",
                                                        backgroundColor: paymentForm.method === method ? "#f0f4ff" : "white",
                                                    }}
                                                >
                                                    <div style={styles.methodIcon}>{getMethodIcon(method)}</div>
                                                    <div style={styles.methodName}>{method}</div>
                                                </div>
                                            ))}
                                        </div>
                                    </>
                                )}

                                {paymentForm.method === "Barcode" && (
                                    <>
                                        <div style={styles.qrWrap}>
                                            <img
                                                src={`${QR_BASE}${encodeURIComponent(qrPayload)}`}
                                                alt="Payment QR Code"
                                                style={styles.qrImage}
                                            />
                                            <div style={styles.qrHint}>Scan with any wallet/banking app, pay the amount, then enter the transaction ID.</div>
                                        </div>
                                        <div style={styles.field}>
                                            <label style={styles.fieldLabel}>Transaction ID (prototype) *</label>
                                            <input
                                                value={paymentForm.transactionId}
                                                onChange={(e) => {
                                                    setPaymentForm({ ...paymentForm, transactionId: e.target.value });
                                                    setPaymentError("");
                                                }}
                                                style={styles.fieldInput}
                                                placeholder="Enter any transaction ID (e.g. REF2026042300451)"
                                                disabled={paymentModal.mode === "verify"}
                                            />
                                        </div>
                                        {paymentModal.mode !== "verify" && (
                                            <div style={styles.pendingNote}>
                                                Prototype: assume guest scanned &amp; paid. Enter any transaction ID, then verify &amp; collect.
                                            </div>
                                        )}
                                    </>
                                )}

                                {paymentForm.method === "Cash" && paymentModal.mode !== "verify" && (
                                    <div style={styles.cashNote}>Cash payment — no transaction ID required.</div>
                                )}

                                <FieldError message={paymentError} />

                                <div className="modal-actions">
                                    <button onClick={closeModal} className="btn btn-cancel btn-md">Cancel</button>
                                    {paymentModal.mode === "verify" ? (
                                        <button onClick={() => handleVerify(paymentModal.invoice)} className="btn btn-success btn-md" disabled={paymentLoading}>
                                            {paymentLoading ? "Verifying..." : "Verify & Collect Payment"}
                                        </button>
                                    ) : (
                                        <button onClick={handleCollectPayment} className="btn btn-success btn-md" disabled={paymentLoading}>
                                            {paymentLoading ? "Processing..." : paymentForm.method === "Barcode" ? "Submit for Verification" : "Confirm Payment"}
                                        </button>
                                    )}
                                </div>
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

const styles = {
    grid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "16px", marginBottom: "24px" },
    card: { backgroundColor: "white", padding: "20px", borderRadius: "10px", boxShadow: "0 2px 10px rgba(0,0,0,0.06)" },
    cardValue: { fontSize: "24px", fontWeight: "bold", color: "#1a1a2e", marginBottom: "6px" },
    cardLabel: { fontSize: "13px", color: "#666" },
    table: { width: "100%", borderCollapse: "collapse", backgroundColor: "white", borderRadius: "12px", overflow: "hidden", boxShadow: "0 2px 10px rgba(0,0,0,0.06)" },
    thead: { backgroundColor: "#1a1a2e" },
    th: { padding: "14px 16px", textAlign: "left", color: "white", fontWeight: "600", fontSize: "13px" },
    tr: { borderBottom: "1px solid #f0f0f0" },
    td: { padding: "14px 16px", color: "#333", fontSize: "14px" },
    guestName: { fontWeight: "bold", color: "#1a1a2e" },
    roomNumber: { fontWeight: "bold", color: "#1a1a2e" },
    roomType: { fontSize: "12px", color: "#666" },
    invoiceNum: { fontWeight: "bold", color: "#4361ee", fontSize: "13px" },
    invoiceDate: { fontSize: "12px", color: "#666" },
    amount: { fontWeight: "bold", color: "#1a1a2e", fontSize: "15px" },
    badge: { padding: "4px 10px", borderRadius: "20px", fontSize: "12px", fontWeight: "500" },
    breakdown: { marginTop: "24px", backgroundColor: "white", padding: "24px", borderRadius: "12px", boxShadow: "0 2px 10px rgba(0,0,0,0.06)" },
    breakdownTitle: { fontSize: "16px", color: "#1a1a2e", marginBottom: "16px" },
    breakdownGrid: { display: "flex", gap: "16px", flexWrap: "wrap" },
    breakdownCard: { backgroundColor: "#f8f9ff", padding: "16px 24px", borderRadius: "10px", textAlign: "center", minWidth: "140px" },
    breakdownIcon: { fontSize: "20px", marginBottom: "8px", fontWeight: "700", color: "#1a1a2e" },
    breakdownMethod: { fontWeight: "bold", color: "#1a1a2e", fontSize: "14px" },
    breakdownAmount: { color: "#2a9d8f", fontWeight: "bold", fontSize: "15px", marginTop: "4px" },
    breakdownCount: { color: "#999", fontSize: "12px", marginTop: "2px" },
    modalInfo: { backgroundColor: "#f8f9ff", borderRadius: "8px", padding: "16px", marginBottom: "20px" },
    modalInfoRow: { display: "flex", justifyContent: "space-between", marginBottom: "8px" },
    modalInfoLabel: { fontSize: "13px", color: "#666" },
    modalInfoValue: { fontSize: "13px", color: "#1a1a2e", fontWeight: "500" },
    modalAmount: { fontSize: "18px", fontWeight: "bold", color: "#1a1a2e" },
    methodLabel: { fontSize: "14px", fontWeight: "bold", color: "#333", marginBottom: "10px" },
    methodCards: { display: "flex", gap: "10px", marginBottom: "16px" },
    methodCard: { flex: 1, padding: "12px", borderRadius: "8px", textAlign: "center", cursor: "pointer", transition: "all 0.2s" },
    methodIcon: { fontSize: "20px", marginBottom: "4px", fontWeight: "700" },
    methodName: { fontSize: "12px", fontWeight: "bold", color: "#333" },
    qrWrap: { textAlign: "center", marginBottom: "16px", padding: "12px", border: "1px solid #eee", borderRadius: "8px", backgroundColor: "#fff" },
    qrImage: { width: "180px", height: "180px", border: "1px solid #eee", borderRadius: "8px", padding: "8px", backgroundColor: "#fff" },
    qrHint: { marginTop: "8px", fontSize: "12px", color: "#666", lineHeight: "1.4" },
    field: { marginBottom: "16px" },
    fieldLabel: { display: "block", marginBottom: "6px", fontSize: "13px", fontWeight: "bold", color: "#333" },
    fieldInput: { width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #ccc", fontSize: "14px", boxSizing: "border-box" },
    cashNote: { backgroundColor: "#d4edda", color: "#155724", padding: "10px", borderRadius: "6px", fontSize: "13px", marginBottom: "16px" },
    pendingNote: { backgroundColor: "#e7f1ff", color: "#0c5460", padding: "10px", borderRadius: "6px", fontSize: "13px", marginBottom: "16px" },
    successContainer: { textAlign: "center", padding: "20px 0" },
};

export default Payments;
