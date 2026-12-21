import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CloseIcon from "@mui/icons-material/Close";
import { Box, IconButton, Typography } from "@mui/material";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import MpegDecoderDetails from "../components/MpegDecoderDetails";
import MpegDecoderStatus from "../components/MpegDecoderStatus";
import ServiceNotifications from "../components/ServiceNotifications";

export default function MpegDecoderPanel({ panelId }) {
    const navigate = useNavigate();
    const { serviceId } = useParams();
    const [service, setService] = useState(null);
    const name = service?.panelId === panelId && service?.serviceId === serviceId ? service.name : null;

    const handleBack = () => navigate(`/panel/${panelId}/display/mpegdecoders`);

    return (
        <>
            <IconButton
                aria-label="back"
                sx={{
                    position: "absolute",
                    left: "0px",
                    top: "0px",
                    color: "text.secondary",
                    padding: "16px",
                    zIndex: 1,
                }}
                onClick={handleBack}
            >
                <ArrowBackIcon />
            </IconButton>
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
                onClick={handleBack}
            >
                <CloseIcon />
            </IconButton>
            <Box sx={{ paddingRight: "58px", paddingLeft: "58px" }}>
                <Typography component="h1" variant="h6" align="center" sx={{ paddingTop: "16px" }}>
                    MPEG DECODER{name ? ` - ${name}` : ""}
                </Typography>
                <MpegDecoderStatus panelId={panelId} serviceId={serviceId} />
            </Box>
            <Box sx={{ paddingX: "16px", paddingBottom: "16px" }}>
                <ServiceNotifications
                    key={`${panelId}:${serviceId}`}
                    panelId={panelId}
                    serviceId={serviceId}
                    type="decoder"
                />
            </Box>
            <MpegDecoderDetails panelId={panelId} serviceId={serviceId} onServiceNameChange={setService} />
        </>
    );
}
