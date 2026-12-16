import CloseIcon from "@mui/icons-material/Close";
import { Alert, Box, IconButton, Typography } from "@mui/material";
import { useNavigate, useParams } from "react-router-dom";
import MpegDecoderStatus from "../components/MpegDecoderStatus";

export default function MpegDecoderPanel({ panelId }) {
    const navigate = useNavigate();
    const { serviceId } = useParams();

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
            <Box sx={{ paddingRight: "58px", paddingLeft: "58px" }}>
                <MpegDecoderStatus panelId={panelId} serviceId={serviceId} />
            </Box>
            <Box sx={{ padding: "16px 58px" }}>
                <Typography variant="h6" gutterBottom>
                    MPEG Decoder
                </Typography>
                <Alert severity="info">Decoder details are not yet available.</Alert>
            </Box>
        </>
    );
}
