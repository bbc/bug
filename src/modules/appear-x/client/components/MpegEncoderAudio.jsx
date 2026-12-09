import BugDetailsCard from "@core/BugDetailsCard";
import BugSelect from "@core/BugSelect";
import { useAlert } from "@utils/Snackbar";

export default function MpegEncoderAudio({ onChange, codecdata, index, audioProfiles, onClose, readOnly }) {
    const sendAlert = useAlert();
    const audioData = codecdata.encoderService.value.audios[index];
    const main = audioData?.main;
    const embedded = main?.source?.embedded;
    const channels = embedded?.channels?.channels;
    const codec = embedded?.codec?.value;
    const firstChannel = channels?.[0]?.channel;
    const supported =
        !!codecdata.encoderService.value.video?.source?.sdi &&
        ["NORMAL", "LOW"].includes(codecdata.videoProfile?.value?.latency) &&
        !audioData?.backup?.value &&
        Object.keys(main?.source || {}).length === 1 &&
        !!main?.destination?.ts &&
        !!main?.profile?.id &&
        !main?.profile?.cpy?.value &&
        !embedded?.componentPriorityList?.value &&
        ["PCM", "DOLBY_E", "AC3", "EAC3"].includes(codec) &&
        (main.passthrough || ["PCM", "DOLBY_E"].includes(codec)) &&
        (!embedded.depdec?.value || (codec === "DOLBY_E" && !main.passthrough)) &&
        embedded.channels?.isCustom === false &&
        Array.isArray(channels) &&
        channels.length === 2 &&
        Number.isInteger(firstChannel) &&
        firstChannel >= 1 &&
        firstChannel <= 15 &&
        firstChannel % 2 === 1 &&
        channels[1]?.channel === firstChannel + 1 &&
        channels.every((channel) => !channel.audioEssenceId?.value) &&
        [undefined, "STEREO"].includes(embedded.channelMode?.value) &&
        [undefined, "LR"].includes(embedded.channelMapping?.value);

    const updateAudio = (callback) => {
        if (readOnly || !supported) return;
        const clonedCodecData = structuredClone(codecdata);
        callback(clonedCodecData.encoderService.value.audios[index]);
        onChange(clonedCodecData);
    };

    if (!supported) {
        return (
            <BugDetailsCard
                title={`Audio ${index + 1}`}
                width="10rem"
                items={[{ name: "Configuration", value: "Read-only. Manage this audio in the Appear UI." }]}
            />
        );
    }

    const codecChanged = (value) => {
        const [newCodec, passthroughMarker] = value.split(":");
        const passthrough = passthroughMarker === "P";
        const profileId = main.profile?.id?.value || audioProfiles?.[0]?.id;
        if (!passthrough && !profileId) {
            sendAlert("Cannot select an encoding source: no audio profile is available.", { variant: "error" });
            return;
        }

        updateAudio(({ main }) => {
            const source = main.source.embedded;
            main.passthrough = passthrough;
            main.profile.id = passthrough ? {} : { value: profileId };
            source.codec = { value: newCodec };
            source.channelMode = newCodec === "PCM" ? { value: "STEREO" } : {};
            source.channelMapping = newCodec === "PCM" && !passthrough ? { value: "LR" } : {};
            source.depdec = newCodec === "DOLBY_E" && !passthrough
                ? { value: { dolbyEProgNum: 1, stereoDownmixMode: "AUTO" } }
                : {};
        });
    };

    return (
        <BugDetailsCard
            closable={!readOnly}
            onClose={() => onClose(index)}
            title={`Audio ${index + 1}`}
            width="10rem"
            items={[
                {
                    name: "Source Codec",
                    value: (
                        <BugSelect
                            disabled={readOnly}
                            value={`${codec}${main.passthrough ? ":P" : ""}`}
                            options={[
                                { id: "PCM", label: "PCM" },
                                { id: "PCM:P", label: "PCM Passthrough" },
                                { id: "DOLBY_E:P", label: "Dolby E Passthrough" },
                                { id: "DOLBY_E", label: "Dolby E Decode" },
                                { id: "AC3:P", label: "Dolby Digital Passthrough" },
                                { id: "EAC3:P", label: "Dolby Digital Plus Passthrough" },
                            ]}
                            onChange={(event) => codecChanged(event.target.value)}
                        />
                    ),
                },
                {
                    name: "Source Channels",
                    value: (
                        <BugSelect
                            disabled={readOnly}
                            value={firstChannel}
                            options={Array.from({ length: 8 }, (_, i) => ({
                                id: i * 2 + 1,
                                label: `Embedded ${i * 2 + 1}-${i * 2 + 2}`,
                            }))}
                            onChange={(event) =>
                                updateAudio(({ main }) => {
                                    const sourceChannels = main.source.embedded.channels.channels;
                                    const channel = Number(event.target.value);
                                    sourceChannels[0].channel = channel;
                                    sourceChannels[1].channel = channel + 1;
                                })
                            }
                        />
                    ),
                },
                !main.passthrough && codec === "DOLBY_E" && {
                    name: "Dolby E Program",
                    value: (
                        <BugSelect
                            disabled={readOnly || !embedded.depdec?.value}
                            value={embedded.depdec?.value?.dolbyEProgNum ?? ""}
                            options={Array.from({ length: 8 }, (_, i) => ({ id: i + 1, label: `${i + 1}` }))}
                            onChange={(event) =>
                                updateAudio(({ main }) => {
                                    main.source.embedded.depdec.value.dolbyEProgNum = Number(event.target.value);
                                })
                            }
                        />
                    ),
                },
                !main.passthrough && {
                    name: "Audio Profile",
                    value: (
                        <BugSelect
                            disabled={readOnly}
                            value={main.profile?.id?.value ?? ""}
                            onChange={(event) =>
                                updateAudio(({ main }) => {
                                    main.profile.id = { value: event.target.value };
                                })
                            }
                            options={audioProfiles || []}
                        />
                    ),
                },
            ]}
        />
    );
}
