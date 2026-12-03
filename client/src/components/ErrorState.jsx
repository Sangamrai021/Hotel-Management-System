const ErrorState = ({ error, onRetry, message = "Failed to load data" }) => {
    const detail = error?.response?.data?.message || error?.message || message;

    return (
        <div className="page-container page-error-wrap">
            <div className="page-error-card">
                <svg
                    width="48"
                    height="48"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#e63946"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                >
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <div className="page-error-title">Something went wrong</div>
                <div className="page-error-msg">{detail}</div>
                <button onClick={onRetry} className="btn btn-primary btn-md page-error-retry">
                    Try Again
                </button>
            </div>
        </div>
    );
};

export default ErrorState;
