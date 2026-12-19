const roomIcon = (
    <>
        <rect x="4" y="2" width="16" height="20" rx="1" />
        <path d="M9 2v4h6V2M9 10h2v2H9zm4 0h2v2h-2zM9 14h2v2H9zm4 0h2v2h-2z" />
    </>
);

const guestIcon = (
    <>
        <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 00-3-3.87" />
        <path d="M16 3.13a4 4 0 010 7.75" />
    </>
);

const ICONS = {
    room: roomIcon,
    hotel: roomIcon,
    guest: guestIcon,
    booking: (
        <>
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
        </>
    ),
    invoice: (
        <>
            <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
            <polyline points="10 9 9 9 8 9" />
        </>
    ),
    payment: (
        <>
            <path d="M21 12V7H5a2 2 0 010-4h14v4" />
            <path d="M3 5v14a2 2 0 002 2h16v-5" />
            <path d="M18 12a2 2 0 000 4h4v-4z" />
        </>
    ),
    user: (
        <>
            <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
            <circle cx="9" cy="7" r="4" />
        </>
    ),
};

const EmptyState = ({ variant = "invoice", title, hint, onResetPage }) => (
    <div className="page-empty">
        <div className="page-empty-icon">
            <svg
                width="48"
                height="48"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#aaa"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
            >
                {ICONS[variant] || ICONS.invoice}
            </svg>
        </div>
        <div className="page-empty-text">{title}</div>
        {hint && <div className="page-empty-hint">{hint}</div>}
        {onResetPage && (
            <button onClick={onResetPage} className="btn btn-primary" style={{ marginTop: "16px" }}>
                Go to first page
            </button>
        )}
    </div>
);

export default EmptyState;
