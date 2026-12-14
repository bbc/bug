import formatData from "./../utils/formatData";

export default ({ tooltip }) => {
    if (!tooltip) return null;

    return (
        <div
            style={{
                position: "absolute",
                left: tooltip.x + 12,
                top: tooltip.y + 12,
                background: "#222",
                color: "#fff",
                padding: "12px 16px",
                borderRadius: 6,
                fontSize: 12,
                pointerEvents: "none",
                zIndex: 1000,
                minWidth: 150,
                boxShadow: "0 4px 12px rgba(0,0,0,0.2)",
            }}
        >
            <strong>{tooltip.title}</strong>

            {tooltip.upload !== undefined && <div style={{ marginTop: 6 }}>Upload: {formatData(tooltip.upload)}</div>}

            {tooltip.download !== undefined && (
                <div style={{ marginTop: 6 }}>Download: {formatData(tooltip.upload)}</div>
            )}

            {tooltip.description && <div style={{ marginTop: 4 }}>{tooltip.description}</div>}
        </div>
    );
};
