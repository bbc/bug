import React from "react";
import BugCard from "@core/BugCard";
import { useApiPoller } from "@hooks/ApiPoller";
import axios from "axios";
import { CardContent, CardHeader, Typography } from "@mui/material";
import Leaflet from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapContainer, Marker, TileLayer, ImageOverlay, Popup, useMap } from "react-leaflet";
import { useSelector } from "react-redux";
import AxiosPut from "@utils/AxiosPut";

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
    const panelConfig = useSelector((state) => state.panelConfig);

    const obstructions = useApiPoller({
        polling: true,
        url: `/container/${panelId}/dish/obstructions`,
        interval: 10000,
    });

    const updateLocation = async (position) => {
        if((position[0] !== parseFloat(panelConfig.data?.latitude)) || (position[1] !== parseFloat(panelConfig.data?.longitude))){
            await AxiosPut(`/api/panelconfig/${panelId}`, {...panelConfig.data, ...{latitude: position[0], longitude: position[1]}});
        }
    };

    const DishMarker = () => {
        const [location, setLocation] = React.useState([51.5191459, -0.1439104]);
        const markerRef = React.useRef(null);
        const map = useMap();

        React.useEffect(() => {
            const getBrowserLocation = () => {
                return new Promise((resolve, reject) => {
                    if (!navigator.geolocation) {
                    reject(new Error("Geolocation is not supported"));
                    return;
                    }

                    navigator.geolocation.getCurrentPosition(
                    (position) => {
                        resolve([
                            position.coords.latitude,
                            position.coords.longitude,
                        ]);
                    },
                    (error) => reject(error),
                    {
                        enableHighAccuracy: true,
                        timeout: 10000,
                        maximumAge: 0,
                    }
                    );
                });
            };

            const getDishLocation = async () => {
                const response = await axios.get(
                    `/container/${panelId}/dish/location`
                );

                if(response.data.data){
                    return [response.data.data.latitude, response.data.data.longitude]
                }

                return []
            }

            const main = async () =>{
                let position = await getDishLocation()

                if(position.length === 0 && panelConfig.data.latitude && panelConfig.data.longitude){
                    position = [parseFloat(panelConfig.data.latitude),parseFloat(panelConfig.data.longitude)]
                } else {
                    position = await getBrowserLocation();
                }

                setLocation(position);
                updateLocation(position)

                map.flyTo(position, 16, {
                    animate: true,
                    duration: 5,
                });
            }

            main();

        }, []);

        const eventHandlers = React.useMemo(
            () => ({
                dragend() {
                    const marker = markerRef.current;
                    if (marker != null) {
                        const position = marker.getLatLng();
                        setLocation([position.lat,position.lng]);
                        updateLocation([position.lat,position.lng])
                        map.flyTo(position, 16, {
                            animate: false,
                            duration: 0,
                        });
                    }
                },
            }),
            []
        );

        return (
            <>
                {obstructions.data ? (
                    <ImageOverlay
                        url={`data:image/png;base64,${obstructions.data.image}`}
                        bounds={getImageBounds(location, 380, 380)}
                        opacity={0.2}
                    />
                ) : null}
                <Marker
                    icon={markerIcon}
                    draggable={true}
                    eventHandlers={eventHandlers}
                    position={location}
                    ref={markerRef}
                >
                    <Popup minWidth={160}>
                        <div style={{ color: "#262626" }}>
                            <Typography variant="subtitle2" sx={{ fontWeight: "bold", mb: 0.5 }}>
                                Starlink Dish
                            </Typography>
                            <Typography variant="body2" sx={{ borderTop: "1px solid #eee", pt: 1 }}>
                                <b>Latitude:</b> {location[0].toFixed(5)}&deg;
                                <br />
                                <b>Longitude:</b> {location[1].toFixed(5)}&deg;
                            </Typography>
                        </div>
                    </Popup>
                </Marker>
              </>
        );
    }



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
                    <MapContainer
                        key={panelId}
                        style={{ height: "100%", width: "100%" }}
                        center={[51.5191459, -0.1439104]}
                        zoom={8}
                    >
                        <TileLayer
                            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                        />

                        <DishMarker/>
                    </MapContainer>
                </div>
            </CardContent>
        </BugCard>
    );
}
