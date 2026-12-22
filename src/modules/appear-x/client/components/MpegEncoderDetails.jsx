import BugDetailsCard from "@core/BugDetailsCard";
import BugDetailsCardAdd from "@core/BugDetailsCardAdd";
import BugLoading from "@core/BugLoading";
import { useApiPoller } from "@hooks/ApiPoller";
import { usePanelToolbarEvent } from "@hooks/PanelToolbarEvent";
import { Alert, Grid } from "@mui/material";
import AxiosGet from "@utils/AxiosGet";
import AxiosPost from "@utils/AxiosPost";
import { useAlert } from "@utils/Snackbar";
import React from "react";
import { useSelector } from "react-redux";
import useAsyncEffect from "use-async-effect";
import { v4 as uuidv4 } from "uuid";
import output from "../templates/output";
import MpegEncoderAudio from "./MpegEncoderAudio";
import MpegEncoderOutput from "./MpegEncoderOutput";
import MpegEncoderService from "./MpegEncoderService";
import MpegEncoderTest from "./MpegEncoderTest";
import MpegEncoderVideo from "./MpegEncoderVideo";

export default function MpegEncoderDetails({ panelId, serviceId, onServiceNameChange }) {
    const [codecdata, setCodecdata] = React.useState({});
    const panelConfig = useSelector((state) => state.panelConfig);
    const timer = React.useRef();
    const sendAlert = useAlert();

    const showAdvanced = panelConfig?.data.showAdvanced;
    const showCodecDropdown = panelConfig?.data.codecSource;
    const readOnly = panelConfig?.data?.protectedServices?.includes(serviceId) ?? false;
    const service = codecdata?.encoderService?.key === serviceId ? codecdata.encoderService.value : null;
    const name = service ? service.label || service.output?.ts?.serviceName || "Unavailable" : null;

    React.useEffect(() => {
        onServiceNameChange({ panelId, serviceId, name });
    }, [panelId, serviceId, name, onServiceNameChange]);

    const audioProfiles = useApiPoller({
        url: `/container/${panelId}/mpegencodeprofile/audio`,
        interval: 20000,
    });

    const ipInterfaces = useApiPoller({
        url: `/container/${panelId}/chassis/ipinterfaces`,
        interval: 22000,
    });

    usePanelToolbarEvent("refresh", () => {
        refreshCodecdata();
    });

    useAsyncEffect(async () => {
        refreshCodecdata();
    }, [panelId]);

    const refreshCodecdata = async () => {
        setCodecdata(await AxiosGet(`/container/${panelId}/mpegencoderservice/${encodeURIComponent(serviceId)}`));
    };

    const onChange = (modifiedCodecData) => {
        if (readOnly) return;
        // the way we do this is to pass the full codecdata to the control, then receive it back on a change
        // this way we can make large specific changes to the data without any dependencies
        setCodecdata(modifiedCodecData);
        timer.current = setTimeout(() => {
            updateBackend(modifiedCodecData);
        }, 400);
    };

    const onAudioClose = async (index) => {
        const modifiedCodecData = { ...codecdata };
        modifiedCodecData.encoderService.value.audios.splice(index, 1);
        onChange(modifiedCodecData);
    };

    const onAudioAdd = async () => {
        const service = codecdata.encoderService.value;
        if (!service.video?.source?.sdi || !["NORMAL", "LOW"].includes(codecdata.videoProfile?.value?.latency)) {
            sendAlert("Cannot add audio for this configuration. Use the Appear UI instead.", { variant: "error" });
            return;
        }
        const components = service.audios.flatMap((audio) => [audio.main, audio.backup?.value].filter(Boolean));
        const reservedPids = [
            service.video?.destination?.ts?.pid,
            service.output?.ts?.pcrPid,
            service.output?.ts?.pmtPid,
        ];
        if (
            reservedPids.some((pid) => !Number.isInteger(pid)) ||
            components.some(
                (component) =>
                    !Number.isInteger(component.uid) ||
                    !Number.isInteger(component.destination?.ts?.pid) ||
                    !Array.isArray(component.source?.embedded?.channels?.channels) ||
                    component.source.embedded.channels.channels.some(
                        (channel) => !Number.isInteger(channel.channel) || channel.audioEssenceId?.value
                    )
            )
        ) {
            sendAlert("Cannot determine available audio channels or PIDs. Use the Appear UI instead.", {
                variant: "error",
            });
            return;
        }
        const usedChannels = new Set(
            components.flatMap((component) =>
                component.source.embedded.channels.channels.map((channel) => channel.channel)
            )
        );
        const channel = Array.from({ length: 8 }, (_, i) => i * 2 + 1).find(
            (first) => !usedChannels.has(first) && !usedChannels.has(first + 1)
        );
        const audioPids = components.map((component) => component.destination.ts.pid);
        const usedPids = new Set([...reservedPids, ...audioPids]);
        let pid = Math.max(200, ...audioPids) + 1;
        while (pid <= 8190 && usedPids.has(pid)) pid++;
        if (pid > 8190) {
            pid = 32;
            while (pid <= 8190 && usedPids.has(pid)) pid++;
        }
        if (!channel || pid > 8190) {
            sendAlert("No audio channel pair or PID is available. Use the Appear UI instead.", { variant: "error" });
            return;
        }
        const uid = Math.max(-1, ...components.map((component) => component.uid)) + 1;
        const clonedCodecData = structuredClone(codecdata);
        clonedCodecData.encoderService.value.audios.push({
            main: {
                uid,
                source: {
                    embedded: {
                        codec: { value: "PCM" },
                        channels: {
                            channels: [
                                { channel, audioEssenceId: {} },
                                { channel: channel + 1, audioEssenceId: {} },
                            ],
                            isCustom: false,
                        },
                        depdec: {},
                        channelMode: { value: "STEREO" },
                        channelMapping: {},
                        componentPriorityList: {},
                    },
                },
                numAuPerPes: {},
                lipSyncAdjustment: {},
                latencyAdjustment: {},
                levelAdjustment: {},
                loudness: {},
                passthrough: true,
                profile: { id: {}, cpy: {} },
                destination: { ts: { language: "eng", pid, audioType: "UNDEFINED" } },
            },
            backup: {},
        });

        onChange(clonedCodecData);
    };

    const onOutputClose = async (index) => {
        const clonedCodecData = { ...codecdata };
        clonedCodecData.outputs.splice(index, 1);
        onChange(clonedCodecData);
    };

    const onOutputAdd = async () => {
        if (!codecdata.outputsKnown) {
            sendAlert("Output mapping is unavailable. Manage outputs in the Appear UI.", { variant: "error" });
            return;
        }
        if (!Array.isArray(codecdata.outputServiceKeys)) {
            sendAlert("Input services are unavailable. Revert pending changes and try again.", { variant: "error" });
            return;
        }
        if (
            codecdata.outputServiceKeys.length !== 1 ||
            typeof codecdata.outputServiceKeys[0] !== "string" ||
            !codecdata.outputServiceKeys[0].trim()
        ) {
            sendAlert("Cannot add an output: exactly one input service is required. Use the Appear UI instead.", {
                variant: "error",
            });
            return;
        }
        const d1InterfaceId = ipInterfaces.data?.find((i) => i.name === "D1")?.id;
        if (!d1InterfaceId || codecdata.ipOutputCards?.[0] == null) {
            sendAlert("Cannot add an output: the D1 interface or IP output card is unavailable.", {
                variant: "error",
            });
            return;
        }
        const dscp = panelConfig.data?.defaultQos;
        if (!Number.isInteger(dscp) || dscp < 0 || dscp > 63) {
            sendAlert("Cannot add an output: set Default QoS (DSCP) to a value from 0 to 63 in panel settings.", {
                variant: "error",
            });
            return;
        }
        const clonedCodecData = { ...codecdata };

        const newOutput = output({
            key: uuidv4(),
            label: `${codecdata?.encoderService?.value?.output?.ts?.serviceName}-output-${
                codecdata.outputs.length + 1
            }`,
            interfaceId: d1InterfaceId,
            dscp,
            sourceId: codecdata.outputServiceKeys[0],
            slot: codecdata?.ipOutputCards?.[0],
        });

        clonedCodecData.outputs.push(newOutput);
        clonedCodecData.editableOutputKeys = [...(codecdata.editableOutputKeys || []), newOutput.key];
        onChange(clonedCodecData);
    };

    const updateBackend = async (codecdata) => {
        // and send to backend to persist
        const url = `/container/${encodeURIComponent(panelId)}/localdata/${encodeURIComponent(serviceId)}`;
        if (!(await AxiosPost(url, codecdata))) {
            sendAlert(`Changes could not be saved`, { variant: "error" });
        } else {
            refreshCodecdata();
        }
    };

    if (!codecdata || Object.keys(codecdata).length === 0) {
        return <BugLoading />;
    }

    return (
        <Grid
            container
            spacing={1}
            sx={{
                padding: "4px",
            }}
        >
            <Grid size={{ xs: 12, md: 6, xl: 8 }}>
                <Grid container spacing={1}>
                    <Grid size={{ xs: 12, xl: 6 }}>
                        <MpegEncoderService
                            codecdata={codecdata}
                            onChange={onChange}
                            showAdvanced={showAdvanced}
                            panelId={panelId}
                            serviceId={serviceId}
                            readOnly={readOnly}
                        />
                        <MpegEncoderTest
                            codecdata={codecdata}
                            onChange={onChange}
                            showAdvanced={showAdvanced}
                            panelId={panelId}
                            serviceId={serviceId}
                            readOnly={readOnly}
                        />
                        <MpegEncoderVideo
                            codecdata={codecdata}
                            onChange={onChange}
                            showAdvanced={showAdvanced}
                            panelId={panelId}
                            serviceId={serviceId}
                            readOnly={readOnly}
                        />
                    </Grid>
                    <Grid size={{ xs: 12, xl: 6 }}>
                        {codecdata?.encoderService?.value?.audios?.map((audio, index) => (
                            <MpegEncoderAudio
                                key={audio.main.uid}
                                codecdata={codecdata}
                                index={index}
                                onChange={onChange}
                                audioProfiles={audioProfiles?.data}
                                onClose={onAudioClose}
                                showAdvanced={showAdvanced}
                                readOnly={readOnly}
                            />
                        ))}
                        {!readOnly && <BugDetailsCardAdd onAdd={onAudioAdd} label="Add Audio" />}
                    </Grid>
                </Grid>
            </Grid>
            <Grid size={{ xs: 12, md: 6, xl: 4 }}>
                {!codecdata.outputsKnown && (
                    <Alert severity="info">
                        Output mapping is unavailable for this input. Manage outputs in the Appear UI.
                    </Alert>
                )}
                {codecdata.outputsKnown && codecdata.outputs.length === 0 && (
                    <Alert severity="info">
                        No matching outputs found. Other outputs may be configured in the Appear UI.
                    </Alert>
                )}
                {codecdata?.outputs.map((output, index) => {
                    const udp = output.value?.transportSettings?.udp;
                    if (!codecdata.editableOutputKeys?.includes(output.key)) {
                        const destinations = udp?.output?.single
                            ? [udp.output.single]
                            : [udp?.output?.cloned?.a, udp?.output?.cloned?.b].filter(Boolean);
                        const transport =
                            Object.keys(output.value?.transportSettings || {})
                                .join(", ")
                                .toUpperCase() || "Unknown";
                        const mapping = Object.keys(output.value?.outputSettings || {}).join(", ") || "Unknown";
                        return (
                            <BugDetailsCard
                                key={output.key}
                                title={`Output ${index + 1}`}
                                items={[
                                    { name: "Name", value: output.value?.label },
                                    { name: "Enabled", value: output.value?.enabled ? "Yes" : "No" },
                                    { name: "Transport", value: transport },
                                    { name: "Mapping", value: mapping },
                                    ...destinations
                                        .filter(
                                            (item) =>
                                                item.destination?.address != null && item.destination?.port != null
                                        )
                                        .map((item) => ({
                                            name: "Destination",
                                            value: `${item.destination.address}:${item.destination.port}`,
                                        })),
                                ]}
                                footerAlert={{ message: "Manage this output in the Appear UI." }}
                            />
                        );
                    }
                    return (
                        <MpegEncoderOutput
                            key={output.key}
                            codecdata={codecdata}
                            index={index}
                            onChange={onChange}
                            onClose={onOutputClose}
                            showAdvanced={showAdvanced}
                            panelId={panelId}
                            showCodecDropdown={showCodecDropdown}
                            ipInterfaces={ipInterfaces.data}
                            readOnly={readOnly}
                        />
                    );
                })}
                {!readOnly && codecdata.outputsKnown && <BugDetailsCardAdd onAdd={onOutputAdd} label="Add Output" />}
            </Grid>
        </Grid>
    );
}
