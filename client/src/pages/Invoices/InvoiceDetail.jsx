import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useInvoiceByBooking, invoicesKeys } from "../../hooks/useInvoices";
import { paymentsKeys } from "../../hooks/usePayments";
import { dashboardKeys } from "../../hooks/useDashboardStats";
import { useQueryClient } from "@tanstack/react-query";
import API from "../../api/axios";

const printStyles = `
  @media print {
    @page { size: A4; margin: 0; }
    html, body {
      margin: 0 !important;
      padding: 0 !important;
      background: white !important;
      height: auto !important;
      min-height: 0 !important;
      overflow: hidden !important;
    }
    body * { visibility: hidden !important; }
    #invoice-page-container, #invoice-page-container * { visibility: visible !important; }
    #invoice-page-container {
      position: absolute !important;
      left: 0 !important;
      top: 0 !important;
      width: 100% !important;
      padding: 0 !important;
      margin: 0 !important;
      min-height: 0 !important;
      height: auto !important;
      background: white !important;
      overflow: hidden !important;
    }
    #invoice-print-root {
      display: block !important;
      width: 100% !important;
      margin: 0 !important;
      padding: 10mm !important;
      box-sizing: border-box !important;
      height: auto !important;
      overflow: visible !important;
    }
    #invoice {
      width: 100% !important;
      max-width: 760px !important;
      margin: 0 auto !important;
      padding: 12px !important;
      box-shadow: none !important;
      border-radius: 0 !important;
      overflow: visible !important;
      page-break-after: avoid !important;
      break-after: avoid-page !important;
      break-inside: avoid !important;
    }
    .no-print { display: none !important; }
  }
`;

const InvoiceDetail = () => {
    const [generating, setGenerating] = useState(false);
    const [error, setError] = useState("");
    const [paymentModal, setPaymentModal] = useState(false);
    const [paymentForm, setPaymentForm] = useState({ method: "Cash", transactionId: "" });
    const [paymentLoading, setPaymentLoading] = useState(false);
    const [paymentError, setPaymentError] = useState("");
    const { bookingId } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const queryClient = useQueryClient();

    const { data: invoice, isLoading, isError, refetch } = useInvoiceByBooking(bookingId);

    const canCollectPayment = ["SuperAdmin", "Manager", "Receptionist"].includes(user?.role);
    const isPendingVerification = invoice?.paymentStatus === "Pending" && invoice?.paymentMethod === "Barcode" && !!invoice?.transactionId;
    const QR_BASE = "https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=";
    const qrPayload = [
        "HMS Payment",
        invoice?.hotel?.name ? `Hotel: ${invoice.hotel.name}` : null,
        invoice?.invoiceNumber ? `Invoice: ${invoice.invoiceNumber}` : null,
        invoice?.guestName ? `Guest: ${invoice.guestName}` : null,
        `Amount: Rs ${Number(invoice?.totalAmount || 0)}`,
    ].filter(Boolean).join(" | ");

    const invalidatePaymentData = () => {
        queryClient.invalidateQueries({ queryKey: invoicesKeys.all });
        queryClient.invalidateQueries({ queryKey: paymentsKeys.all });
        queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    };

    const handleGenerate = async () => {
        setGenerating(true);
        setError("");
        try {
            await API.post(`/invoices/booking/${bookingId}`);
            invalidatePaymentData();
            await refetch();
        } catch (err) {
            setError(err.response?.data?.message || "Failed to generate invoice");
        } finally {
            setGenerating(false);
        }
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
            await API.post("/payments/collect", {
                invoiceId: invoice._id,
                method: paymentForm.method,
                transactionId: paymentForm.method === "Barcode" ? transactionId : null,
            });
            setPaymentModal(false);
            invalidatePaymentData();
        } catch (err) {
            setPaymentError(err.response?.data?.message || "Failed to collect payment");
        } finally {
            setPaymentLoading(false);
        }
    };

    const handleVerifyPayment = async () => {
        setPaymentError("");
        setPaymentLoading(true);
        try {
            await API.patch(`/payments/invoice/${invoice._id}/verify`);
            setPaymentModal(false);
            invalidatePaymentData();
        } catch (err) {
            setPaymentError(err.response?.data?.message || "Failed to verify payment");
        } finally {
            setPaymentLoading(false);
        }
    };

    const getMethodIcon = (method) => {
        switch (method) {
            case "Cash": return "Rs";
            case "Barcode": return "QR";
            default: return "•";
        }
    };

    if (isLoading) return <div style={styles.center}>Loading...</div>;
    if (isError) return <div style={styles.center}>{error || "Failed to load invoice"}</div>;

    if (!invoice) {
        return (
            <div style={styles.center}>
                <div style={{ textAlign: "center" }}>
                    <div style={{ fontSize: "64px", marginBottom: "16px" }}>Invoice</div>
                    <p style={{ fontSize: "18px", marginBottom: "8px", color: "#333" }}>
                        No invoice generated yet
                    </p>
                    <p style={{ fontSize: "14px", color: "#666", marginBottom: "24px" }}>
                        Generate an invoice for this booking
                    </p>
                    {error && <p style={{ color: "#dc2626", marginBottom: "12px", fontSize: "14px" }}>{error}</p>}
                    {canCollectPayment && (
                        <button
                            onClick={handleGenerate}
                            className="btn btn-success btn-md"
                            disabled={generating}
                        >
                            {generating ? "Generating..." : "Generate Invoice"}
                        </button>
                    )}
                </div>
            </div>
        );
    }

    return (
        <>
            <style>{printStyles}</style>
            <div style={styles.container} id="invoice-page-container">

                {/* Actions Bar */}
                <div style={styles.actions} className="no-print">
                    <button
                        onClick={() => navigate("/invoices")}
                        className="btn btn-cancel btn-md"
                    >
                        ← Back to Invoices
                    </button>
                    <div style={styles.actionRight}>
                        {/* Payment Status Badge */}
                        <span style={{
                            ...styles.paymentBadge,
                            backgroundColor: invoice.paymentStatus === "Paid" ? "#d4edda" : isPendingVerification ? "#e7f1ff" : "#fff3cd",
                            color: invoice.paymentStatus === "Paid" ? "#155724" : isPendingVerification ? "#0c5460" : "#856404",
                        }}>
                            {invoice.paymentStatus === "Paid" ? "Paid" : isPendingVerification ? "Pending Verification" : "Pending"}
                        </span>
                        <button
                            onClick={() => {
                                const prevTitle = document.title;
                                document.title = "";
                                const restore = () => {
                                    document.title = prevTitle;
                                    window.removeEventListener("afterprint", restore);
                                };
                                window.addEventListener("afterprint", restore);
                                window.print();
                            }}
                            className="btn btn-primary btn-md"
                        >
                            Print / PDF
                        </button>
                    </div>
                </div>

                <div style={styles.layout} id="invoice-print-root">

                    {/* Left — Invoice Document */}
                    <div style={styles.invoiceWrapper}>
                        <div style={styles.invoice} id="invoice">
                            {/* Hotel Header */}
                            <div style={styles.invoiceHeader}>
                                <h1 style={styles.hotelName}>
                                    {invoice.hotel?.name || "Hotel Management"}
                                </h1>
                                <p style={styles.hotelDetail}>{invoice.hotel?.address}</p>
                                <p style={styles.hotelDetail}>Phone: {invoice.hotel?.phone}</p>
                                <p style={styles.hotelDetail}>Email: {invoice.hotel?.email}</p>
                            </div>

                            <div style={styles.divider} />

                            <div style={styles.invoiceMeta}>
                                <div>
                                    <div style={styles.invoiceLabel}>INVOICE</div>
                                    <div style={styles.invoiceNumber}>
                                        {invoice.invoiceNumber ||
                                            `INV-${invoice._id.slice(-8).toUpperCase()}`}
                                    </div>
                                </div>
                                <div style={{ textAlign: "right" }}>
                                    <div style={styles.invoiceLabel}>DATE</div>
                                    <div style={styles.invoiceNumber}>
                                        {new Date(invoice.invoiceDate).toLocaleDateString()}
                                    </div>
                                </div>
                            </div>

                            <div style={styles.divider} />

                            <div style={styles.row}>
                                <span style={styles.rowLabel}>Guest Name</span>
                                <span style={styles.rowValue}>{invoice.guestName}</span>
                            </div>
                            <div style={styles.row}>
                                <span style={styles.rowLabel}>Room No</span>
                                <span style={styles.rowValue}>{invoice.roomNumber}</span>
                            </div>
                            <div style={styles.row}>
                                <span style={styles.rowLabel}>Room Type</span>
                                <span style={styles.rowValue}>{invoice.roomType}</span>
                            </div>

                            <div style={styles.divider} />

                            <div style={styles.row}>
                                <span style={styles.rowLabel}>Check In</span>
                                <span style={styles.rowValue}>
                                    {new Date(invoice.checkIn).toLocaleDateString()}
                                </span>
                            </div>
                            <div style={styles.row}>
                                <span style={styles.rowLabel}>Check Out</span>
                                <span style={styles.rowValue}>
                                    {new Date(invoice.checkOut).toLocaleDateString()}
                                </span>
                            </div>
                            <div style={styles.row}>
                                <span style={styles.rowLabel}>Days</span>
                                <span style={styles.rowValue}>{invoice.days}</span>
                            </div>

                            <div style={styles.divider} />

                            <div style={styles.row}>
                                <span style={styles.rowLabel}>Price Per Night</span>
                                <span style={styles.rowValue}>
                                    Rs. {invoice.pricePerNight?.toLocaleString()}
                                </span>
                            </div>

                            <div style={styles.divider} />

                            <div style={{ ...styles.row, ...styles.totalRow }}>
                                <span style={styles.totalLabel}>Total Amount</span>
                                <span style={styles.totalValue}>
                                    Rs. {invoice.totalAmount?.toLocaleString()}
                                </span>
                            </div>

                            <div style={styles.divider} />

                            <div style={styles.row}>
                                <span style={styles.rowLabel}>Payment Status</span>
                                <span style={{
                                    fontWeight: "bold",
                                    color: invoice.paymentStatus === "Paid" ? "#2a9d8f" : isPendingVerification ? "#4361ee" : "#f4a261",
                                }}>
                                    {invoice.paymentStatus === "Paid" ? "PAID" : isPendingVerification ? "PENDING VERIFICATION" : "PENDING"}
                                </span>
                            </div>

                            {invoice.paymentMethod && (
                                <div style={styles.row}>
                                    <span style={styles.rowLabel}>Payment Method</span>
                                    <span style={styles.rowValue}>
                                        {getMethodIcon(invoice.paymentMethod)} {invoice.paymentMethod}
                                    </span>
                                </div>
                            )}

                            {invoice.transactionId && (
                                <div style={styles.row}>
                                    <span style={styles.rowLabel}>Transaction ID</span>
                                    <span style={styles.rowValue}>{invoice.transactionId}</span>
                                </div>
                            )}

                            {invoice.paidAt && (
                                <div style={styles.row}>
                                    <span style={styles.rowLabel}>Paid At</span>
                                    <span style={styles.rowValue}>
                                        {new Date(invoice.paidAt).toLocaleString()}
                                    </span>
                                </div>
                            )}

                            <div style={styles.divider} />

                            <p style={styles.footer}>
                                Thank you for staying with us!
                                <br />
                                We hope to see you again.
                            </p>
                        </div>
                    </div>

                    {/* Right — Payment Panel */}
                    <div style={styles.rightPanel} className="no-print">

                        {/* Payment Status Card */}
                        <div style={{
                            ...styles.paymentStatusCard,
                            backgroundColor: invoice.paymentStatus === "Paid" ? "#d4edda" : isPendingVerification ? "#e7f1ff" : "#fff3cd",
                            border: `1px solid ${invoice.paymentStatus === "Paid" ? "#2a9d8f" : isPendingVerification ? "#4361ee" : "#e9c46a"}`,
                        }}>
                            <div style={styles.paymentStatusIcon}>
                                {invoice.paymentStatus === "Paid" ? "Paid" : isPendingVerification ? "Verify" : "Pending"}
                            </div>
                            <div style={styles.paymentStatusText}>
                                {invoice.paymentStatus === "Paid"
                                    ? "PAYMENT RECEIVED"
                                    : isPendingVerification ? "PENDING VERIFICATION" : "PAYMENT PENDING"}
                            </div>
                            <div style={styles.paymentStatusAmount}>
                                Rs. {invoice.totalAmount?.toLocaleString()}
                            </div>
                        </div>

                        {invoice.paymentStatus === "Pending" && !isPendingVerification && canCollectPayment && (
                            <button
                                onClick={() => {
                                    setPaymentModal(true);
                                    setPaymentForm({ method: "Cash", transactionId: "" });
                                    setPaymentError("");
                                }}
                                style={styles.collectBtn}
                            >
                                Collect Payment
                            </button>
                        )}

                        {isPendingVerification && canCollectPayment && (
                            <button
                                onClick={handleVerifyPayment}
                                style={styles.collectBtn}
                                disabled={paymentLoading}
                            >
                                {paymentLoading ? "Verifying..." : "Verify & Collect Payment"}
                            </button>
                        )}

                        {/* Payment Details if Paid */}
                        {invoice.paymentStatus === "Paid" && (
                            <div style={styles.paidDetails}>
                                <h4 style={styles.paidDetailsTitle}>Payment Details</h4>
                                <div style={styles.paidRow}>
                                    <span style={styles.paidLabel}>Method</span>
                                    <span style={styles.paidValue}>
                                        {getMethodIcon(invoice.paymentMethod)} {invoice.paymentMethod}
                                    </span>
                                </div>
                                {invoice.transactionId && (
                                    <div style={styles.paidRow}>
                                        <span style={styles.paidLabel}>Trans ID</span>
                                        <span style={styles.paidValue}>{invoice.transactionId}</span>
                                    </div>
                                )}
                                {invoice.paidAt && (
                                    <div style={styles.paidRow}>
                                        <span style={styles.paidLabel}>Paid At</span>
                                        <span style={styles.paidValue}>
                                            {new Date(invoice.paidAt).toLocaleDateString()}
                                        </span>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Booking Summary */}
                        <div style={styles.summaryCard}>
                            <h4 style={styles.summaryTitle}>Booking Summary</h4>
                            <div style={styles.paidRow}>
                                <span style={styles.paidLabel}>Hotel</span>
                                <span style={styles.paidValue}>{invoice.hotel?.name}</span>
                            </div>
                            <div style={styles.paidRow}>
                                <span style={styles.paidLabel}>Guest</span>
                                <span style={styles.paidValue}>{invoice.guestName}</span>
                            </div>
                            <div style={styles.paidRow}>
                                <span style={styles.paidLabel}>Room</span>
                                <span style={styles.paidValue}>
                                    {invoice.roomNumber} — {invoice.roomType}
                                </span>
                            </div>
                            <div style={styles.paidRow}>
                                <span style={styles.paidLabel}>Days</span>
                                <span style={styles.paidValue}>{invoice.days} nights</span>
                            </div>
                        </div>

                        {/* Accountant notice */}
                        {user?.role === "Accountant" && invoice.paymentStatus === "Pending" && (
                            <div style={styles.accountantNotice}>
                                View Only — Contact Manager or Receptionist to collect payment
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Collect Payment Modal */}
            {paymentModal && (
                <div style={styles.overlay}>
                    <div style={styles.modal}>
                        <h3 style={styles.modalTitle}>Collect Payment</h3>

                        <div style={styles.modalInfo}>
                            <div style={styles.modalRow}>
                                <span style={styles.modalLabel}>Guest</span>
                                <span style={styles.modalValue}>{invoice.guestName}</span>
                            </div>
                            <div style={styles.modalRow}>
                                <span style={styles.modalLabel}>Room</span>
                                <span style={styles.modalValue}>{invoice.roomNumber}</span>
                            </div>
                            <div style={styles.modalRow}>
                                <span style={styles.modalLabel}>Amount</span>
                                <span style={styles.modalAmount}>
                                    Rs. {invoice.totalAmount?.toLocaleString()}
                                </span>
                            </div>
                        </div>

                        <div style={styles.methodLabel}>Payment Method</div>
                        <div style={styles.methodCards}>
                            {["Cash", "Barcode"].map((method) => (
                                <div
                                    key={method}
                                    onClick={() => { setPaymentForm({ method, transactionId: "" }); setPaymentError(""); }}
                                    style={{
                                        ...styles.methodCard,
                                        border: paymentForm.method === method
                                            ? "2px solid #4361ee"
                                            : "2px solid #e0e0e0",
                                        backgroundColor: paymentForm.method === method
                                            ? "#f0f4ff"
                                            : "white",
                                    }}
                                >
                                    <div style={styles.methodIcon}>{getMethodIcon(method)}</div>
                                    <div style={styles.methodName}>{method}</div>
                                </div>
                            ))}
                        </div>

                        {paymentForm.method === "Barcode" && (
                            <>
                                <div style={{ textAlign: "center", marginBottom: "16px", padding: "12px", border: "1px solid #eee", borderRadius: "8px" }}>
                                    <img src={`${QR_BASE}${encodeURIComponent(qrPayload)}`} alt="Payment QR Code" style={{ width: "180px", height: "180px", border: "1px solid #eee", borderRadius: "8px", padding: "8px", backgroundColor: "#fff" }} />
                                    <div style={{ marginTop: "8px", fontSize: "12px", color: "#666" }}>Scan, pay, then enter the transaction ID.</div>
                                </div>
                                <div style={styles.transField}>
                                    <label style={styles.transLabel}>Transaction ID (prototype) *</label>
                                    <input
                                        value={paymentForm.transactionId}
                                        onChange={(e) => {
                                            setPaymentForm({ ...paymentForm, transactionId: e.target.value });
                                            setPaymentError("");
                                        }}
                                        style={styles.transInput}
                                        placeholder="Enter any transaction ID (e.g. REF2026042300451)"
                                    />
                                </div>
                                <div style={{ backgroundColor: "#e7f1ff", color: "#0c5460", padding: "10px", borderRadius: "6px", fontSize: "13px", marginBottom: "16px" }}>
                                    Prototype: assume guest scanned &amp; paid. Enter any transaction ID, then verify &amp; collect.
                                </div>
                            </>
                        )}

                        {paymentForm.method === "Cash" && (
                            <div style={styles.cashNote}>
                                Cash payment — no transaction ID required
                            </div>
                        )}

                        {paymentError && <p style={{ color: "#dc2626", marginBottom: "12px", fontSize: "14px" }}>{paymentError}</p>}

                        <div style={styles.modalButtons}>
                            <button
                                onClick={() => { setPaymentModal(false); setPaymentError(""); }}
                                className="btn btn-cancel btn-md"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleCollectPayment}
                                className="btn btn-success btn-md"
                                disabled={paymentLoading}
                            >
                                {paymentLoading ? "Processing..." : paymentForm.method === "Barcode" ? "Submit for Verification" : "Confirm Payment"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

const styles = {
    container: { padding: "24px", backgroundColor: "#f0f2f5", minHeight: "calc(100vh - 60px)" },
    actions: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" },
    actionRight: { display: "flex", alignItems: "center", gap: "12px" },
    backBtn: { backgroundColor: "#f0f0f0", color: "#333", border: "none", padding: "10px 20px", borderRadius: "6px", cursor: "pointer", fontSize: "14px" },
    paymentBadge: { padding: "6px 16px", borderRadius: "20px", fontSize: "13px", fontWeight: "500" },
    printBtn: { backgroundColor: "#1a1a2e", color: "white", border: "none", padding: "10px 20px", borderRadius: "6px", cursor: "pointer", fontSize: "14px" },
    layout: { display: "flex", gap: "24px", alignItems: "flex-start" },
    invoiceWrapper: { flex: "0 0 480px" },
    invoice: { backgroundColor: "white", padding: "24px", borderRadius: "12px", boxShadow: "0 2px 10px rgba(0,0,0,0.08)", maxWidth: "760px" },
    invoiceHeader: { textAlign: "center", marginBottom: "20px" },
    hotelName: { fontSize: "20px", color: "#1a1a2e", marginBottom: "6px" },
    hotelDetail: { fontSize: "13px", color: "#666", marginBottom: "2px" },
    invoiceMeta: { display: "flex", justifyContent: "space-between", marginBottom: "8px" },
    invoiceLabel: { fontSize: "11px", color: "#999", letterSpacing: "2px", marginBottom: "4px" },
    invoiceNumber: { fontSize: "15px", fontWeight: "bold", color: "#1a1a2e" },
    divider: { borderTop: "1px dashed #ccc", margin: "10px 0" },
    row: { display: "flex", justifyContent: "space-between", marginBottom: "6px" },
    rowLabel: { color: "#666", fontSize: "14px" },
    rowValue: { color: "#1a1a2e", fontWeight: "500", fontSize: "14px" },
    totalRow: { marginTop: "8px" },
    totalLabel: { fontSize: "18px", fontWeight: "bold", color: "#1a1a2e" },
    totalValue: { fontSize: "18px", fontWeight: "bold", color: "#2a9d8f" },
    footer: { textAlign: "center", color: "#666", marginTop: "20px", fontSize: "13px", fontStyle: "italic", lineHeight: "1.6" },
    rightPanel: { flex: 1, display: "flex", flexDirection: "column", gap: "16px" },
    paymentStatusCard: { padding: "24px", borderRadius: "12px", textAlign: "center" },
    paymentStatusIcon: { fontSize: "40px", marginBottom: "8px" },
    paymentStatusText: { fontSize: "14px", fontWeight: "bold", color: "#333", marginBottom: "4px" },
    paymentStatusAmount: { fontSize: "24px", fontWeight: "bold", color: "#1a1a2e" },
    collectBtn: { width: "100%", padding: "14px", backgroundColor: "#1a1a2e", color: "white", border: "none", borderRadius: "8px", cursor: "pointer", fontSize: "15px", fontWeight: "500" },
    paidDetails: { backgroundColor: "white", padding: "20px", borderRadius: "12px", boxShadow: "0 2px 10px rgba(0,0,0,0.06)" },
    paidDetailsTitle: { fontSize: "14px", color: "#1a1a2e", marginBottom: "14px", fontWeight: "bold" },
    paidRow: { display: "flex", justifyContent: "space-between", marginBottom: "8px" },
    paidLabel: { fontSize: "13px", color: "#666" },
    paidValue: { fontSize: "13px", color: "#1a1a2e", fontWeight: "500" },
    summaryCard: { backgroundColor: "white", padding: "20px", borderRadius: "12px", boxShadow: "0 2px 10px rgba(0,0,0,0.06)" },
    summaryTitle: { fontSize: "14px", color: "#1a1a2e", marginBottom: "14px", fontWeight: "bold" },
    accountantNotice: { backgroundColor: "#fff3cd", borderLeft: "4px solid #e9c46a", padding: "12px 16px", borderRadius: "6px", fontSize: "13px", color: "#856404" },
    generateBtn: { backgroundColor: "#2a9d8f", color: "white", border: "none", padding: "12px 28px", borderRadius: "8px", cursor: "pointer", fontSize: "15px" },
    overlay: { position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh", backgroundColor: "rgba(0,0,0,0.5)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1000 },
    modal: { backgroundColor: "white", padding: "32px", borderRadius: "12px", boxShadow: "0 4px 20px rgba(0,0,0,0.15)", width: "100%", maxWidth: "420px" },
    modalTitle: { fontSize: "20px", color: "#1a1a2e", marginBottom: "20px" },
    modalInfo: { backgroundColor: "#f8f9ff", borderRadius: "8px", padding: "16px", marginBottom: "20px" },
    modalRow: { display: "flex", justifyContent: "space-between", marginBottom: "8px" },
    modalLabel: { fontSize: "13px", color: "#666" },
    modalValue: { fontSize: "13px", color: "#1a1a2e", fontWeight: "500" },
    modalAmount: { fontSize: "20px", fontWeight: "bold", color: "#1a1a2e" },
    methodLabel: { fontSize: "14px", fontWeight: "bold", color: "#333", marginBottom: "10px" },
    methodCards: { display: "flex", gap: "10px", marginBottom: "16px" },
    methodCard: { flex: 1, padding: "12px", borderRadius: "8px", textAlign: "center", cursor: "pointer", transition: "all 0.2s" },
    methodIcon: { fontSize: "24px", marginBottom: "4px" },
    methodName: { fontSize: "12px", fontWeight: "bold", color: "#333" },
    transField: { marginBottom: "16px" },
    transLabel: { display: "block", marginBottom: "6px", fontSize: "13px", fontWeight: "bold", color: "#333" },
    transInput: { width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #ccc", fontSize: "14px", boxSizing: "border-box" },
    cashNote: { backgroundColor: "#d4edda", color: "#155724", padding: "10px", borderRadius: "6px", fontSize: "13px", marginBottom: "16px" },
    modalButtons: { display: "flex", gap: "12px", marginTop: "20px" },
    cancelBtn: { flex: 1, padding: "10px", backgroundColor: "#f0f0f0", color: "#333", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "15px" },
    confirmBtn: { flex: 1, padding: "10px", backgroundColor: "#2a9d8f", color: "white", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "15px" },
    center: { display: "flex", justifyContent: "center", alignItems: "center", height: "80vh", fontSize: "18px", flexDirection: "column" },
};

export default InvoiceDetail;