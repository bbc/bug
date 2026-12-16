import CloseIcon from "@mui/icons-material/Close";
import { Box, IconButton } from "@mui/material";
import { useNavigate, useParams } from "react-router-dom";
import MpegDecoderDetails from "../components/MpegDecoderDetails";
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
            <MpegDecoderDetails panelId={panelId} serviceId={serviceId} />
        </>
    );
}
