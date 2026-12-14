import { Box } from "@mui/material";

export default function BugDotSeparator({ sx = {} }) {
    return (
        <Box component="span" aria-hidden="true" sx={{ color: "text.secondary", ...sx }}>
            &bull;
        </Box>
    );
}
