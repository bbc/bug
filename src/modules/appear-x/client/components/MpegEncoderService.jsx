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

    const testProfiles = useApiPoller({
        url: showAdvanced ? `/container/${panelId}/mpegencodeprofile/testgenerator` : null,
        interval: 20000,
    });

    const updateOutput = (callback) => {
        if (readOnly) return;
        const clonedCodecData = { ...codecdata };
        callback(clonedCodecData);
        onChange(clonedCodecData);
    };

    const service = codecdata?.encoderService?.value;
    const testGenerator = service?.testGenerator?.value;
    const testProfileId = typeof testGenerator?.profile?.id === "string" ? testGenerator.profile.id : "";
    const testProfileCopy = testGenerator?.profile?.cpy?.value;
    const testRequired = testGenerator?.enable === true || service?.signalLoss === "TEST_GENERATOR";
    const availableTestProfiles = Array.isArray(testProfiles?.data) ? testProfiles.data : [];
    const testProfileOptions = testProfileCopy
        ? [{ id: testProfileId, label: testProfileCopy.label || "Custom test profile" }]
        : [
              { id: "", label: "No test profile", disabled: testRequired },
              ...availableTestProfiles.map(({ key, value }) => ({ id: key, label: value.label || key })),
          ];
    if (!testProfileOptions.some(({ id }) => id === testProfileId)) {
        testProfileOptions.unshift({
            id: testProfileId,
            label: codecdata?.testGeneratorProfile?.value?.label || `Unavailable (${testProfileId})`,
            disabled: true,
        });
    }

    const selectTestProfile = (id) => {
        const profile = availableTestProfiles.find(({ key }) => key === id);
        if (
            testProfiles.status !== "success" ||
            testProfileCopy ||
            codecdata.originalTestGeneratorProfile ||
            (id ? !profile : testRequired)
        ) {
            return;
        }
        const reference = { ...testGenerator?.profile, id, cpy: {} };
        updateOutput((draft) => {
            draft.encoderService = {
                ...draft.encoderService,
                value: {
                    ...service,
                    testGenerator: profile ? { value: { enable: false, ...testGenerator, profile: reference } } : {},
                },
            };
            draft.testGeneratorProfile = profile ?? null;
        });
    };

    const source = service?.video?.source;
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
                showAdvanced && {
                    name: "Test Profile",
                    value: (
                        <BugSelect
                            disabled={
                                readOnly ||
                                !!testProfileCopy ||
                                !!codecdata.originalTestGeneratorProfile ||
                                testProfiles.status !== "success"
                            }
                            value={testProfileId}
                            onChange={(event) => selectTestProfile(event.target.value)}
                            options={testProfileOptions}
                            helperText={
                                codecdata.originalTestGeneratorProfile
                                    ? "Save or cancel the profile edits before changing the assignment."
                                    : undefined
                            }
                            slotProps={{ select: { displayEmpty: true, inputProps: { "aria-label": "Test Profile" } } }}
                        />
                    ),
                },
                {
                    name: "On Signal Loss",
                    value: (
                        <BugSelect
                            disabled={readOnly}
                            value={codecdata?.encoderService.value.signalLoss}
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
