import { faArrowRightFromBracket, faArrowRightToBracket } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Box } from "@mui/material";
import { Fragment } from "react";

export default function VideoResolution({ input, output }) {
    if (!input && !output) return null;

    return (
        <Box
            sx={{
                display: "grid",
                gridTemplateColumns: "1.25em max-content",
                columnGap: 1,
                alignItems: "center",
                "& svg": { color: "primary.main" },
            }}
        >
            {[
                { label: "Input", icon: faArrowRightToBracket, value: input },
                { label: "Output", icon: faArrowRightFromBracket, value: output },
            ].map((row) => (
                <Fragment key={row.label}>
                    <FontAwesomeIcon icon={row.icon} title={row.label} />
                    <Box>{row.value || "Unavailable"}</Box>
                </Fragment>
            ))}
        </Box>
    );
}
