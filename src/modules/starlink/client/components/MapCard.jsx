import BugCard from "@core/BugCard";
import { useApiPoller } from "@hooks/ApiPoller";
import { CardContent, CardHeader } from "@mui/material";
import Leaflet from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapContainer, Marker, TileLayer, ImageOverlay } from "react-leaflet";
import { Box, Typography } from "@mui/material";
import { height } from "@mui/system";

const getImageBounds = (center, widthMeters, heightMeters) => {
    const [lat, lng] = center;

    const latOffset = heightMeters / 2 / 111320;
    const lngOffset = widthMeters / 2 / (111320 * Math.cos((lat * Math.PI) / 180));

    return [
        [lat - latOffset, lng - lngOffset],
        [lat + latOffset, lng + lngOffset],
    ];
};

const markerIcon = new Leaflet.Icon({
    iconUrl: "/images/leaflet/marker-icon.png",
    shadowUrl: "/images/leaflet/marker-shadow.png",
    iconAnchor: [17, 40],
    iconSize: [34, 40],
});

export default function MapCard({ panelId, height = "18rem" }) {
    const location = useApiPoller({
        polling: true,
        url: `/container/${panelId}/dish/location`,
        interval: 10000,
    });

    const obstructions = useApiPoller({
        polling: true,
        url: `/container/${panelId}/dish/obstructions`,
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
                    height,
                }}
            >
                <div
                    id="map-wrapper"
                    style={{ paddingBottom: "0.75em", height: "100%", width: "100%", position: "relative" }}
                >
                    {/* {location.data ? ( */}
                    <MapContainer
                        key={panelId}
                        style={{ height: "100%", width: "100%" }}
                        center={[location?.data?.latitude || 51.5138925, location?.data?.longitude || -0.230043]}
                        zoom={20}
                    >
                        <TileLayer
                            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                        />

                        {obstructions.data ? (
                            <ImageOverlay
                                url={`data:image/png;base64,${obstructions.data.image}`}
                                bounds={getImageBounds([51.5138925, -0.230043], 100, 100)}
                                opacity={0.8}
                            />
                        ) : null}

                        <Marker
                            icon={markerIcon}
                            draggable={false}
                            position={{
                                lat: location?.data?.latitude || 51.5138925,
                                lng: location?.data?.longitude || -0.230043,
                            }}
                        >
                            Dish Name
                        </Marker>
                    </MapContainer>
                    {/* ) : (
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
                                        sm: "2rem",
                                        md: "4rem",
                                    },
                                    fontWeight: 400,
                                    lineHeight: 1.1,
                                }}
                            >
                                No Location Available
                            </Typography>
                        </Box>
                    )} */}
                </div>
            </CardContent>
        </BugCard>
    );
}
