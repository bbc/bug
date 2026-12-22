import BugDetailsCard from "@core/BugDetailsCard";
import BugSelect from "@core/BugSelect";
import BugTextField from "@core/BugTextField";
import { Alert, Box, InputAdornment } from "@mui/material";
import { useAlert } from "@utils/Snackbar";
import {
    bitrateRange,
    setLatency as updateLatency,
    validBitrate,
} from "../../container/utils/mpeg-video-constraints.mjs";

export default function MpegEncoderVideo({ codecdata, onChange, showAdvanced, readOnly }) {
    const sendAlert = useAlert();
    const updateCodecData = (callback) => {
        if (readOnly) return;
        const clonedCodecData = structuredClone(codecdata);
        callback(clonedCodecData);
        onChange(clonedCodecData);
    };

    const setLatency = (latency) => {
        updateCodecData((codecdata) => {
            updateLatency(codecdata.videoProfile.value, latency);
        });
    };

    const fixScanGop = (profile) => {
        if (profile.codec === "HEVC" && profile.gop?.structure === "IPB") {
            const count = profile.resolution.scan === "INTERLACED" ? 4 : 8;
            if (profile.gop.maxBframes !== count) {
                profile.gop.maxBframes = count;
                profile.gop.size = count * 8;
                profile.gop.ldb = false;
            }
        }
    };

    const setFrameRate = (frameRate) => {
        updateCodecData((codecdata) => {
            const resolution = codecdata.videoProfile.value.resolution;
            resolution.fps = frameRate;
            const modes = scanningModes(resolution);
            if (!modes.includes(resolution.scan)) resolution.scan = modes[0];
            fixScanGop(codecdata.videoProfile.value);
        });
    };

    const formatOptions = [
        {
            id: "V_1080",
            horizontal: "H_1920",
            label: "1920 x 1080",
            fps: ["FPS_25", "FPS_29_97", "FPS_30", "FPS_50", "FPS_59_94", "FPS_60"],
        },
        { id: "V_720", horizontal: "H_1280", label: "1280 x 720", fps: ["FPS_29_97", "FPS_50", "FPS_59_94", "FPS_60"] },
        { id: "V_576", horizontal: "H_720", label: "720 x 576", fps: ["FPS_25"] },
        { id: "V_480", horizontal: "H_720", label: "720 x 480", fps: ["FPS_29_97"] },
        {
            id: "V_2160",
            horizontal: "H_3840",
            label: "3840 x 2160",
            fps: ["FPS_25", "FPS_29_97", "FPS_30", "FPS_50", "FPS_59_94", "FPS_60"],
        },
    ];

    const setVerticalResolution = (resolution) => {
        updateCodecData((codecdata) => {
            const format = formatOptions.find((option) => option.id === resolution);
            const current = codecdata.videoProfile.value.resolution;
            current.vertical = format.id;
            current.horizontal = format.horizontal;
            const modes = scanningModes(current);
            if (!modes.includes(current.scan)) current.scan = modes[0];
            fixScanGop(codecdata.videoProfile.value);
        });
    };

    const scanningModes = (resolution) => {
        const modes = [];
        if (
            ["V_1080", "V_576", "V_480"].includes(resolution.vertical) &&
            ["FPS_25", "FPS_29_97"].includes(resolution.fps)
        )
            modes.push("INTERLACED");
        if (["V_720", "V_1080", "V_2160"].includes(resolution.vertical)) modes.push("PROGRESSIVE");
        return modes;
    };

    const getAvcProfile = (chromaSampling, bitDepth) => {
        if (chromaSampling === "CS_420") {
            // 4:2:0
            if (bitDepth === 8) {
                return "HIGH";
            } else {
                return "HIGH10";
            }
        } else {
            // 4:2:2
            return "HIGH42210";
        }
    };

    const getAvcProfiles = () => {
        if (codecdata.videoProfile.value.resolution.chromaSampling === "CS_420") {
            // 4:2:0
            if (codecdata.videoProfile.value.bitDepth === 8) {
                return [
                    { id: "MAIN", label: "Main" },
                    { id: "HIGH", label: "High" },
                ];
            } else {
                return [{ id: "HIGH10", label: "High 10" }];
            }
        } else {
            // 4:2:2
            return [{ id: "HIGH42210", label: "High 4:2:2 10" }];
        }
    };

    const getHevcProfile = (chromaSampling, bitDepth) => {
        if (chromaSampling === "CS_420") {
            // 4:2:0
            if (bitDepth === 8) {
                return "MAIN";
            } else {
                return "MAIN10";
            }
        } else {
            // 4:2:2
            return "MAIN42210";
        }
    };

    const getHevcProfiles = () => {
        if (codecdata.videoProfile.value.resolution.chromaSampling === "CS_420") {
            // 4:2:0
            if (codecdata.videoProfile.value.bitDepth === 8) {
                return [{ id: "MAIN", label: "Main" }];
            } else {
                return [{ id: "MAIN10", label: "Main 10" }];
            }
        } else {
            // 4:2:2
            return [{ id: "MAIN42210", label: "Main 4:2:2 10" }];
        }
    };

    const setChromaSampling = (chromaSampling) => {
        updateCodecData((clonedCodecdata) => {
            clonedCodecdata.videoProfile.value.resolution.chromaSampling = chromaSampling;
            if (codecdata.videoProfile.value.codec === "AVC") {
                clonedCodecdata.videoProfile.value.cparams.avc.profile = getAvcProfile(
                    chromaSampling,
                    codecdata.videoProfile.value.bitDepth
                );
            } else if (codecdata.videoProfile.value.codec === "HEVC") {
                clonedCodecdata.videoProfile.value.cparams.hevc.profile = getHevcProfile(
                    chromaSampling,
                    codecdata.videoProfile.value.bitDepth
                );
            }
        });
    };

    const setBitDepth = (bitDepth) => {
        updateCodecData((codecdata) => {
            codecdata.videoProfile.value.bitDepth = bitDepth;
            if (codecdata.videoProfile.value.codec === "AVC") {
                codecdata.videoProfile.value.cparams.avc.profile = getAvcProfile(
                    codecdata.videoProfile.value.resolution.chromaSampling,
                    bitDepth
                );
            } else if (codecdata.videoProfile.value.codec === "HEVC") {
                codecdata.videoProfile.value.cparams.hevc.profile = getHevcProfile(
                    codecdata.videoProfile.value.resolution.chromaSampling,
                    bitDepth
                );
            }
        });
    };

    const setCodec = (codec) => {
        updateCodecData((codecdata) => {
            const profile = codecdata.videoProfile.value;
            profile.codec = codec;
            if (codec === "AVC") {
                profile.cparams = {
                    avc: {
                        profile: getAvcProfile(profile.resolution.chromaSampling, profile.bitDepth),
                        level: "AUTO",
                        codingMode: "AUTO",
                        idrFrequency: 4,
                        cabac: false,
                    },
                };
            } else {
                profile.cparams = {
                    hevc: {
                        profile: getHevcProfile(profile.resolution.chromaSampling, profile.bitDepth),
                        level: "AUTO",
                        tier: "High",
                        idrFrequency: 0,
                    },
                };
            }
            updateLatency(profile, profile.latency);
        });
    };

    const profile = codecdata.videoProfile.value;
    const bitrates = bitrateRange(profile);
    const bitrate = profile.bitrate;
    const cbr = Number.isInteger(bitrate?.cbr);
    const bitrateValue = cbr ? bitrate.cbr : bitrate?.cvbr?.averageBitrate;
    const currentFormat = formatOptions.find(
        (option) => option.id === profile.resolution.vertical && option.horizontal === profile.resolution.horizontal
    );
    const availableFormats = formatOptions.filter(
        (option) =>
            option.fps.includes(profile.resolution.fps) &&
            (option.id !== "V_2160" || codecdata.originalVideoFormat?.vertical === option.id) &&
            (option.id !== "V_2160" ||
                (profile.codec === "HEVC" && codecdata.originalVideoFormat?.fps === profile.resolution.fps))
    );
    if (!availableFormats.some((option) => option.id === profile.resolution.vertical)) {
        availableFormats.push({
            id: profile.resolution.vertical,
            label: `${profile.resolution.horizontal} x ${profile.resolution.vertical} (current)`,
        });
    }

    return (
        <>
            {!bitrates && (
                <Alert severity="warning">
                    This video configuration is not supported for bitrate changes in BUG. Use the Appear UI.
                </Alert>
            )}
            {bitrates && !validBitrate(profile) && (
                <Alert severity="warning">
                    The bitrate is outside the permitted range. Adjust it before saving, or use the Appear UI for CVBR.
                </Alert>
            )}
            <BugDetailsCard
                title={`Video Profile ${codecdata?.videoProfile.value.label}`}
                width="10rem"
                items={[
                    {
                        name: "Latency",
                        value: (
                            <BugSelect
                                disabled={readOnly || !bitrates}
                                value={profile.latency}
                                helperText={
                                    profile.codec === "AVC" && profile.latency === "ULL"
                                        ? "Ultra Low does not reduce AVC encoding latency compared with Low."
                                        : undefined
                                }
                                slotProps={{ formHelperText: { sx: { color: "warning.main" } } }}
                                options={[
                                    { id: "NORMAL", label: "Normal" },
                                    { id: "LOW", label: "Low" },
                                    { id: "ULL", label: "Ultra Low" },
                                ]}
                                onChange={(event) => setLatency(event.target.value)}
                            ></BugSelect>
                        ),
                    },
                    {
                        name: cbr ? "Bitrate" : "CVBR Average",
                        value: (
                            <BugTextField
                                disabled={readOnly || !cbr || !bitrates}
                                changeOnBlur
                                fullWidth
                                value={(cbr ? bitrate.cbr : bitrateValue) / 1000000}
                                onChange={(event) => {
                                    const value = Number(event.target.value);
                                    if (Number.isFinite(value) && value >= bitrates.min && value <= bitrates.max) {
                                        updateCodecData((codecdata) => {
                                            codecdata.videoProfile.value.bitrate.cbr = Math.round(value * 1000000);
                                        });
                                    } else {
                                        sendAlert(`Choose a bitrate between ${bitrates.min} and ${bitrates.max} Mb/s`, {
                                            variant: "error",
                                        });
                                    }
                                }}
                                type="text"
                                helperText={bitrates ? `${bitrates.min}-${bitrates.max} Mb/s` : "Use the Appear UI"}
                                InputProps={{
                                    endAdornment: <InputAdornment position="end">Mb/s</InputAdornment>,
                                }}
                            />
                        ),
                    },
                    showAdvanced && {
                        name: "Codec",
                        value: (
                            <BugSelect
                                disabled={readOnly || !bitrates}
                                value={codecdata?.videoProfile?.value?.codec}
                                options={[
                                    ...(profile.resolution.vertical === "V_2160"
                                        ? []
                                        : [{ id: "AVC", label: "AVC (h264)" }]),
                                    { id: "HEVC", label: "HEVC (h265)" },
                                ]}
                                onChange={(event) => setCodec(event.target.value)}
                            ></BugSelect>
                        ),
                    },
                    showAdvanced &&
                        codecdata?.videoProfile?.value?.codec === "AVC" && {
                            name: "AVC Profile",
                            value: (
                                <BugSelect
                                    disabled={readOnly}
                                    value={codecdata?.videoProfile?.value?.cparams.avc.profile}
                                    options={getAvcProfiles()}
                                    onChange={(event) =>
                                        updateCodecData((codecdata) => {
                                            codecdata.videoProfile.value.cparams.avc.profile = event.target.value;
                                        })
                                    }
                                ></BugSelect>
                            ),
                        },
                    showAdvanced &&
                        codecdata?.videoProfile?.value?.codec === "HEVC" && {
                            name: "HEVC Profile",
                            value: (
                                <BugSelect
                                    disabled={readOnly}
                                    value={codecdata?.videoProfile?.value?.cparams.hevc.profile}
                                    options={getHevcProfiles()}
                                    onChange={(event) =>
                                        updateCodecData((codecdata) => {
                                            codecdata.videoProfile.value.cparams.hevc.profile = event.target.value;
                                        })
                                    }
                                ></BugSelect>
                            ),
                        },
                    {
                        name: "Frame Rate",
                        value: (
                            <BugSelect
                                disabled={readOnly || !currentFormat || profile.resolution.vertical === "V_2160"}
                                value={codecdata?.videoProfile?.value?.resolution.fps}
                                options={[
                                    { id: "FPS_25", label: "25 fps" },
                                    { id: "FPS_29_97", label: "29.97 fps" },
                                    { id: "FPS_30", label: "30 fps" },
                                    { id: "FPS_50", label: "50 fps" },
                                    { id: "FPS_59_94", label: "59.94 fps" },
                                    { id: "FPS_60", label: "60 fps" },
                                ].filter(
                                    (option) =>
                                        currentFormat?.fps.includes(option.id) || option.id === profile.resolution.fps
                                )}
                                onChange={(event) => setFrameRate(event.target.value)}
                            ></BugSelect>
                        ),
                    },
                    {
                        name: "Resolution",
                        value: (
                            <BugSelect
                                disabled={readOnly || !currentFormat}
                                value={profile.resolution.vertical}
                                options={availableFormats}
                                onChange={(event) => setVerticalResolution(event.target.value)}
                            />
                        ),
                    },
                    {
                        name: "Scanning Mode",
                        value: (
                            <BugSelect
                                disabled={readOnly || !currentFormat}
                                value={codecdata?.videoProfile?.value?.resolution.scan}
                                options={scanningModes(profile.resolution).map((id) => ({
                                    id,
                                    label: id === "INTERLACED" ? "Interlaced" : "Progressive",
                                }))}
                                onChange={(event) =>
                                    updateCodecData((codecdata) => {
                                        codecdata.videoProfile.value.resolution.scan = event.target.value;
                                        fixScanGop(codecdata.videoProfile.value);
                                    })
                                }
                            ></BugSelect>
                        ),
                    },
                    {
                        name: "Color",
                        value: (
                            <Box sx={{ display: "flex" }}>
                                <BugSelect
                                    disabled={readOnly}
                                    value={codecdata?.videoProfile?.value?.resolution.chromaSampling}
                                    options={[
                                        { id: "CS_420", label: "4:2:0" },
                                        { id: "CS_422", label: "4:2:2" },
                                    ]}
                                    onChange={(event) => setChromaSampling(event.target.value)}
                                ></BugSelect>
                                <Box sx={{ padding: "4px" }}></Box>
                                <BugSelect
                                    disabled={readOnly}
                                    value={codecdata?.videoProfile?.value?.bitDepth}
                                    options={[
                                        { id: 8, label: "8 bit" },
                                        { id: 10, label: "10 bit" },
                                    ]}
                                    onChange={(event) => setBitDepth(event.target.value)}
                                ></BugSelect>
                            </Box>
                        ),
                    },
                ]}
            />
        </>
    );
}
