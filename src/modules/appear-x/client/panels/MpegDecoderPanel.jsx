import CloseIcon from "@mui/icons-material/Close";
import { Alert, Box, IconButton, Typography } from "@mui/material";
import { useNavigate } from "react-router-dom";

export default function MpegDecoderPanel({ panelId }) {
    const navigate = useNavigate();

    return (
        <>
            <IconButton
                aria-label="close"
                sx={{
                    position: "absolute",
                    right: "0px",
                    top: "0px",
                    color: "text.secondary",
                    padding: "16px",
                    zIndex: 1,
                }}
                onClick={() => navigate(`/panel/${panelId}/display/mpegdecoders`)}
            >
                <CloseIcon />
            </IconButton>
            <Box sx={{ padding: "16px 58px" }}>
                <Typography variant="h6" gutterBottom>
                    MPEG Decoder
                </Typography>
                <Alert severity="info">Decoder details are not yet available.</Alert>
            </Box>
        </>
    );
}
