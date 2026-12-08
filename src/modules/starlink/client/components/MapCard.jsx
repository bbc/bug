import BugCard from "@core/BugCard";
import { useApiPoller } from "@hooks/ApiPoller";
import { CardContent, CardHeader } from "@mui/material";
import Leaflet from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapContainer, Marker, TileLayer } from "react-leaflet";
import { Box, Typography } from "@mui/material";

const markerIcon = new Leaflet.Icon({
    iconUrl: "/images/leaflet/marker-icon.png",
    shadowUrl: "/images/leaflet/marker-shadow.png",
    iconAnchor: [17, 40],
    iconSize: [34, 40],
});

export default function MapCard({ panelId }) {
    const location = useApiPoller({
        polling: true,
        url: `/container/${panelId}/dish/location`,
        interval: 10000,
    });

    return (
        <BugCard>
            <CardHeader title={"Dish Location"} />
            <CardContent
                sx={{
                    padding: 1,
                    "&.MuiCardContent-root:last-child": {
                        paddingBottom: 0,
                    },
                    height: "19.25rem",
                }}
            >
                <div
                    id="map-wrapper"
                    style={{ paddingBottom: "0.75em", height: "100%", width: "100%", position: "relative" }}
                >
                    {location.data ? (
                        <MapContainer
                            key={panelId}
                            style={{ height: "100%", width: "100%" }}
                            center={[location.data.latitude, location.data.longitude]}
                            zoom={16}
                        >
                            <TileLayer
                                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                            />

                            <Marker
                                icon={markerIcon}
                                draggable={false}
                                position={{ lat: location.data.latitude, lng: location.data.longitude }}
                            >
                                Dish Name
                            </Marker>
                        </MapContainer>
                    ) : (
                        <Box
                            sx={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                textAlign: "center",
                                p: 6,
                            }}
                        >
                            <Typography
                                variant="h1"
                                sx={{
                                    fontSize: {
                                        xs: "1rem",
                                        sm: "3rem",
                                        md: "5rem",
                                    },
                                    fontWeight: 400,
                                    lineHeight: 1.1,
                                }}
                            >
                                No Location Available
                            </Typography>
                        </Box>
                    )}
                </div>
            </CardContent>
        </BugCard>
    );
}
