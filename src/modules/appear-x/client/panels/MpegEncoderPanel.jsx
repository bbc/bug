import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CloseIcon from "@mui/icons-material/Close";
import { Box, IconButton, Stack, Typography } from "@mui/material";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import MpegEncoderDetails from "../components/MpegEncoderDetails";
import MpegEncoderStatus from "../components/MpegEncoderStatus";
import ServiceNotifications, { ServiceProtectionNotice } from "../components/ServiceNotifications";
export default function EncoderPanel({ panelId }) {
    const navigate = useNavigate();
    const params = useParams();
    const [service, setService] = useState(null);
    const name = service?.panelId === panelId && service?.serviceId === params.serviceId ? service.name : null;

    const handleBack = () => {
        navigate(`/panel/${panelId}/display/mpegencoders`);
    };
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
            <Box>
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
            </Box>
            <Box
                sx={{
                    paddingRight: "58px",
                    paddingLeft: "58px",
                }}
            >
                <Typography component="h1" variant="h6" align="center" sx={{ paddingTop: "16px" }}>
                    MPEG ENCODER{name ? ` - ${name}` : ""}
                </Typography>
                <MpegEncoderStatus panelId={panelId} serviceId={params.serviceId} />
            </Box>
            <Stack spacing={2} useFlexGap sx={{ paddingX: "16px", paddingBottom: "16px" }}>
                <ServiceProtectionNotice serviceId={params.serviceId} />
                <ServiceNotifications
                    key={`${panelId}:${params.serviceId}`}
                    panelId={panelId}
                    serviceId={params.serviceId}
                    type="encoder"
                />
            </Stack>
            <MpegEncoderDetails
                key={`${panelId}:${params.serviceId}`}
                panelId={panelId}
                serviceId={params.serviceId}
                onServiceNameChange={setService}
            />
        </>
    );
}
