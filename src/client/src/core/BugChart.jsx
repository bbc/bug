import BugTimePicker from "@core/BugTimePicker";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import ArrowLeftIcon from "@mui/icons-material/ArrowLeft";
import ArrowRightIcon from "@mui/icons-material/ArrowRight";
import { Box, Button } from "@mui/material";
import AxiosGet from "@utils/AxiosGet";
import { useWindowSize } from "@utils/WindowSize";
import { format } from "date-fns";
import { useCallback, useEffect, useRef, useState } from "react";
import {ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import useAsyncEffect from "use-async-effect";

const tooltipLabelColor = (theme) =>
    theme.palette.mode === "dark" ? "rgba(255, 255, 255, 0.7)" : "rgba(0, 0, 0, 0.7)";

export default function BugChart({ url, mockApiData = null, sx = {} , series = []}) {
    const rangeSpan = 10;
    const initialRange = [Date.now() - rangeSpan * 60000, Date.now()];
    const timer = useRef();
    const windowSize = useWindowSize();

    const [enableAutoRefresh, setEnableAutoRefresh] = useState(true);
    const [range, setRange] = useState(initialRange);
    const [stats, setStats] = useState(mockApiData);

    const doAutoRefresh = useCallback(() => {
        setRange([Date.now() - rangeSpan * 60000, Date.now()]);
        timer.current = setTimeout(doAutoRefresh, 5000);
    }, []);

    useAsyncEffect(async () => {
        if (url) {
            const [baseUrl, query] = url.split("?", 2);
            const rangedUrl = `${baseUrl}/${range[0]}/${range[1]}${query ? `?${query}` : ""}`;
            const fetchedStats = await AxiosGet(rangedUrl);
            const parsedStats =  fetchedStats.map((stat)=>{
                stat.timestamp = new Date(stat.timestamp).getTime();
                return stat;
            })
            setStats(parsedStats);
        }
    }, [url, range]);

    useEffect(() => {
        if (enableAutoRefresh) {
            doAutoRefresh();
        } else {
            clearTimeout(timer.current);
        }
        return () => {
            clearTimeout(timer.current);
        };
    }, [enableAutoRefresh, doAutoRefresh]);

    if (!stats) {
        return null;
    }

    const handleBack = (mins) => {
        setEnableAutoRefresh(false);
        setRange([range[0] - mins * 60000, range[1] - mins * 60000]);
    };

    const handleForward = (mins) => {
        let newEnd = range[1] + mins * 60000;
        if (newEnd > Date.now()) {
            setEnableAutoRefresh(true);
            newEnd = Date.now();
        } else {
            setEnableAutoRefresh(false);
        }
        setRange([newEnd - rangeSpan * 60000, newEnd]);
    };

    const handleLatest = () => {
        setEnableAutoRefresh(true);
    };

    const handleTimePickerChange = (value) => {
        setEnableAutoRefresh(false);
        let newEnd = value.getTime();
        if (newEnd > Date.now()) {
            newEnd = Date.now();
        }
        setRange([newEnd - rangeSpan * 60000, newEnd]);
    };

    const getSeries = (key) =>{
        const filteredSeries = series.filter(item=> item.key === key);
        return filteredSeries[0];
    }

    const getTooltipContent = ({ active, payload }) => {

    if (active && payload?.length) {
        const timestamp = payload[0].payload.timestamp;

        return (
            <Box
                sx={{
                    padding: "0.5rem",
                    backgroundColor: "background.default",
                    color: (theme) =>
                        theme.palette.mode === "dark" ? "rgba(255, 255, 255, 0.5)" : "rgba(0, 0, 0, 0.55)",
                }}
            >
                <div>
                    <Box component="span" sx={{ fontWeight: 500, color: tooltipLabelColor }}>
                        TIME:
                    </Box>
                    {" "}{format(timestamp, "kk:mm:ss")}
                </div>
                {
                    payload.map((item)=>{
                        const series = getSeries(item.name)
                        let value = item.payload[item.name]
                        if(!Number.isNaN(value)){
                            value = value.toFixed(2);
                        }


                        return(
                            <div>
                                <Box component="span" sx={{ fontWeight: 500, color: tooltipLabelColor }}>
                                    {series.name.toUpperCase()}:
                                </Box>
                                {" "}{value}{series.unit ? series.unit : ""}
                            </div>
                        )
                    })
                }
            </Box>
        );
    }

    return null;
};

    return (
        <Box
            sx={{
                "& .recharts-legend-item": {
                    marginLeft: "16px",
                },
                display: 'flex',
                flexDirection: 'column',
                width: '100%',
                ...sx
            }}
        >
            <ResponsiveContainer width="100%" height="100%">
                <ComposedChart barGap={1} data={stats} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                    {series.map(line=>{
                        return <Line key={line.key} isAnimationActive={false} dataKey={line.key} stroke={line.color} />
                    })}
                    <Legend
                        width={280}
                        layout="vertical"
                        wrapperStyle={{
                            top: "20px",
                            right: "20px",
                            backgroundColor: "#333",
                            border: "1px solid #333",
                            borderRadius: "3px",
                            lineHeight: "1.5rem",
                            opacity: 0.8,
                            fontSize: "0.8rem"
                        }}
                        formatter={(value) => {
                            const line = getSeries(value);
                            return line.name.toUpperCase();
                        }}
                    />
                    <XAxis
                        dataKey="timestamp"
                        type="number"
                        domain={range}
                        tickCount={5}
                        tickFormatter={(value) => {
                            return format(value, "kk:mm");
                        }}
                    />
                    <YAxis
                        width={80}
                    />
                    <Tooltip content={getTooltipContent}/>
                </ComposedChart>
            </ResponsiveContainer>
            <Box
                sx={{
                    textAlign: "center",
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                    marginTop: -10
                }}
            >
                <Button
                    sx={{ margin: "8px" }}
                    variant="contained"
                    color="secondary"
                    onClick={() => handleBack(5)}
                    startIcon={<ArrowLeftIcon />}
                >
                    5 min
                </Button>

                <Button
                    sx={{ margin: "8px" }}
                    variant="contained"
                    color={enableAutoRefresh ? "primary" : "secondary"}
                    onClick={handleLatest}
                    startIcon={<AccessTimeIcon />}
                >
                    Latest
                </Button>

                <BugTimePicker value={range[1] ?? 0} onChange={handleTimePickerChange} minutesStep={5} />

                <Button
                    sx={{ margin: "8px" }}
                    variant="contained"
                    disabled={enableAutoRefresh}
                    color="secondary"
                    onClick={() => handleForward(5)}
                    endIcon={<ArrowRightIcon />}
                >
                    5 min
                </Button>
            </Box>
        </Box>
    );
}
