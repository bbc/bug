import React from "react";
import StarlinkInfo from "../components/StarlinkInfo";

export default function MainPanel({ panelId }) {
    return (
        <>
            <StarlinkInfo panelId={panelId} />
        </>
    );
}
