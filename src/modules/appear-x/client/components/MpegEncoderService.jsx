import BugDetailsCard from "@core/BugDetailsCard";
import BugSelect from "@core/BugSelect";
import BugTextField from "@core/BugTextField";
import { useApiPoller } from "@hooks/ApiPoller";
import { Switch } from "@mui/material";

export default function MpegEncoderService({ codecdata, onChange, showAdvanced, panelId, readOnly }) {
    const videoProfiles = useApiPoller({
        url: `/container/${panelId}/mpegencodeprofile/video`,
        interval: 20000,
    });

    const colorProfiles = useApiPoller({
        url: `/container/${panelId}/mpegencodeprofile/color`,
        interval: 20000,
    });

    const updateOutput = (callback) => {
        if (readOnly) return;
        const clonedCodecData = { ...codecdata };
        callback(clonedCodecData);
        onChange(clonedCodecData);
    };

    const source = codecdata?.encoderService?.value?.video?.source;
    const connector = source?.sdi?.connectors?.split("_")[1];
    const sourceType =
        Object.keys(source || {})
            .join(", ")
            .toUpperCase() || "Unknown";
    const slotPort = connector
        ? `Slot ${codecdata?.encoderService?.value?.slot} / Port ${connector}`
        : `Slot ${codecdata?.encoderService?.value?.slot} / ${sourceType}`;

    return (
        <BugDetailsCard
            title="Service"
            width="10rem"
            items={[
                {
                    name: "Enabled",
                    value: (
                        <Switch
                            disabled={readOnly}
                            checked={codecdata?.encoderService.value.enabled}
                            onChange={(event) =>
                                updateOutput((codecdata) => {
                                    codecdata.encoderService.value.enabled = event.target.checked;
                                })
                            }
                        />
                    ),
                },
                {
                    name: "Slot/Port",
                    value: <BugTextField disabled value={slotPort}></BugTextField>,
                },
                {
                    name: "Name",
                    value: (
                        <BugTextField
                            disabled={readOnly}
                            changeOnBlur
                            value={codecdata?.encoderService.value.label}
                            placeholder={codecdata?.encoderService?.value?.output?.ts?.serviceName}
                            onChange={(event) =>
                                updateOutput((codecdata) => {
                                    codecdata.encoderService.value.label = event.target.value;
                                })
                            }
                        ></BugTextField>
                    ),
                },
                showAdvanced && {
                    name: "Video Profile",
                    value: (
                        <BugSelect
                            disabled={readOnly}
                            value={codecdata?.encoderService?.value?.video?.profile?.id}
                            onChange={(event) =>
                                updateOutput((codecdata) => {
                                    codecdata.encoderService.value.video.profile.id = event.target.value;
                                })
                            }
                            options={videoProfiles?.data ? videoProfiles.data : []}
                        ></BugSelect>
                    ),
                },
                showAdvanced && {
                    name: "Color Profile",
                    value: (
                        <BugSelect
                            disabled={readOnly}
                            value={codecdata?.encoderService?.value?.color?.value?.profile?.id}
                            onChange={(event) =>
                                updateOutput((codecdata) => {
                                    codecdata.encoderService.value.color.value.profile.id = event.target.value;
                                })
                            }
                            options={colorProfiles?.data ? colorProfiles.data : []}
                        ></BugSelect>
                    ),
                },
                {
                    name: "On Signal Loss",
                    value: (
                        <BugSelect
                            disabled={readOnly}
                            value={codecdata?.encoderService.value.signalLoss}
                            helperText={
                                !codecdata?.testGeneratorProfile
                                    ? "Test generator profile unavailable. Select it in the Appear UI or refresh."
                                    : undefined
                            }
                            onChange={(event) =>
                                updateOutput((codecdata) => {
                                    codecdata.encoderService.value.signalLoss = event.target.value;
                                })
                            }
                            options={[
                                { id: "COLOR_BAR", label: "Color Bar" },
                                { id: "BLACK_FRAME", label: "Black Frame" },
                                { id: "FREEZE_FRAME", label: "Freeze Frame" },
                                {
                                    id: "TEST_GENERATOR",
                                    label: "Test Generator",
                                    disabled: !codecdata?.testGeneratorProfile,
                                },
                            ]}
                        ></BugSelect>
                    ),
                },
                {
                    name: "Test Enabled",
                    value: (
                        <Switch
                            checked={codecdata?.encoderService?.value?.testGenerator?.value?.enable === true}
                            disabled={
                                readOnly ||
                                !codecdata?.testGeneratorProfile ||
                                typeof codecdata?.encoderService?.value?.testGenerator?.value?.enable !== "boolean"
                            }
                            onChange={(event) =>
                                updateOutput((codecdata) => {
                                    codecdata.encoderService.value.testGenerator.value.enable = event.target.checked;
                                })
                            }
                        />
                    ),
                },
            ]}
        />
    );
}
