const TableSkeleton = ({
    rows = 5,
    columns = 5,
    columnWidths = [],
    titleWidth = 160,
    toolbarWidths = [],
    cardCount = 0,
}) => (
    <div className="page-container">
        <div className="page-header">
            <div className="dash-skel" style={{ height: "24px", width: titleWidth }} />
        </div>
        {toolbarWidths.length > 0 && (
            <div className="page-toolbar">
                <div className="page-toolbar-left">
                    {toolbarWidths.map((width, index) => (
                        <div
                            key={index}
                            className="dash-skel"
                            style={{ width, height: "36px", borderRadius: "6px" }}
                        />
                    ))}
                </div>
            </div>
        )}
        {cardCount > 0 && (
            <div className="dash-kpi-grid">
                {Array.from({ length: cardCount }, (_, index) => (
                    <div key={index} className="dash-skel dash-skel-card" />
                ))}
            </div>
        )}
        <div className="page-skel-table">
            {Array.from({ length: rows }, (_, rowIndex) => (
                <div key={rowIndex} className="page-skel-row">
                    {Array.from({ length: columns }, (_, columnIndex) => (
                        <div
                            key={columnIndex}
                            className="page-skel-cell"
                            style={{ width: columnWidths[columnIndex] || `${Math.floor(100 / columns)}%` }}
                        />
                    ))}
                </div>
            ))}
        </div>
    </div>
);

export default TableSkeleton;
