import BugConfigFormPanelGroup from "@core/BugConfigFormPanelGroup";
import BugConfigFormTextField from "@core/BugConfigFormTextField";
import BugConfigFormSwitch from "@core/BugConfigFormSwitch";
import BugConfigWrapper from "@core/BugConfigWrapper";
import BugLoading from "@core/BugLoading";
import { useConfigFormHandler } from "@hooks/ConfigFormHandler";
import { Grid } from "@mui/material";
import { useSelector } from "react-redux";

export default function ConfigPanel() {
    const panelConfig = useSelector((state) => state.panelConfig);

    if (panelConfig.status === "loading") {
        return <BugLoading />;
    }

    if (panelConfig.status !== "success") {
        return null;
    }

    const { register, handleSubmit, control, errors, validateServer, messages, watch } = useConfigFormHandler({
        panelId: panelConfig.data.id,
    });

    const telemetryEnabled = watch("telemetry");

    return (
        <>
            <BugConfigWrapper config={panelConfig.data} handleSubmit={handleSubmit}>
                <Grid size={{ xs: 12 }}>
                    <BugConfigFormTextField
                        name="title"
                        control={control}
                        rules={{ required: true }}
                        fullWidth
                        error={errors.title}
                        defaultValue={panelConfig.data.title}
                        label="Panel Title"
                    />
                </Grid>
                <Grid size={{ xs: 12 }}>
                    <BugConfigFormTextField
                        name="description"
                        control={control}
                        fullWidth
                        error={errors.description}
                        defaultValue={panelConfig.data.description}
                        label="Description"
                    />
                </Grid>
                <Grid size={{ xs: 12 }}>
                    <BugConfigFormTextField
                        name="address"
                        control={control}
                        fullWidth
                        error={errors.address}
                        rules={{ required: true }}
                        defaultValue={panelConfig.data.address}
                        label="Address"
                    />
                </Grid>
                <Grid size={{ xs: 12 }}>
                    <BugConfigFormTextField
                        name="port"
                        control={control}
                        fullWidth
                        type="number"
                        error={errors.port}
                        rules={{ required: true }}
                        defaultValue={panelConfig.data.port}
                        label="Port"
                    />
                </Grid>
                <Grid size={{ xs: 12 }}>
                    <BugConfigFormTextField
                        name="interval"
                        control={control}
                        fullWidth
                        type="number"
                        error={errors.interval}
                        defaultValue={panelConfig.data.interval}
                        label="Interval"
                        helperText="Interval in seconds to poll the Starlink dishy."
                    />
                </Grid>
                <Grid size={{ xs: 12 }}>
                    <BugConfigFormTextField
                        name="latitude"
                        control={control}
                        fullWidth
                        error={errors.latitude}
                        defaultValue={panelConfig.data.latitude}
                        label="Latitude"
                        helperText="Dish location for fixed installations."
                    />
                </Grid>
                          <Grid size={{ xs: 12 }}>
                    <BugConfigFormTextField
                        name="longitude"
                        control={control}
                        fullWidth
                        error={errors.longitude}
                        defaultValue={panelConfig.data.longitude}
                        label="Longitude"
                        helperText="Dish location for fixed installations."
                    />
                </Grid>

                <Grid size={{ xs: 12 }}>
                    <BugConfigFormSwitch
                        name="telemetry"
                        label="Enable Telemetry"
                        helperText="Enable telemetry to send data to an InfluxDB."
                        control={control}
                        defaultValue={panelConfig.data.telemetry}
                        fullWidth
                    />
                </Grid>

                {telemetryEnabled ? (
                    <>
                        <Grid size={{ xs: 12 }}>
                            <BugConfigFormTextField
                                name="telemetryUrl"
                                control={control}
                                fullWidth
                                error={errors.telemetryUrl}
                                rules={{ required: telemetryEnabled }}
                                defaultValue={panelConfig.data.telemetryUrl}
                                label="Telemetry Address"
                            />
                        </Grid>

                        <Grid size={{ xs: 12 }}>
                            <BugConfigFormTextField
                                name="telemetryToken"
                                control={control}
                                fullWidth
                                error={errors.telemetryToken}
                                defaultValue={panelConfig.data.telemetryToken}
                                label="Telemetry Token"
                                helperText="InfluxDB token, optional."
                            />
                        </Grid>

                        <Grid size={{ xs: 12 }}>
                            <BugConfigFormTextField
                                name="telemetryOrganization"
                                control={control}
                                fullWidth
                                error={errors.telemetryOrganization}
                                defaultValue={panelConfig.data.telemetryOrganization}
                                rules={{ required: telemetryEnabled }}
                                label="Telemetry Organization"
                                helperText="InfluxDB organization to send telemetry data to."
                            />
                        </Grid>

                        <Grid size={{ xs: 12 }}>
                            <BugConfigFormTextField
                                name="telemetryBucket"
                                control={control}
                                fullWidth
                                error={errors.telemetryBucket}
                                defaultValue={panelConfig.data.telemetryBucket}
                                label="Telemetry Bucket"
                                helperText="InfluxDB bucket to send telemetry data to."
                                rules={{ required: telemetryEnabled }}
                            />
                        </Grid>
                    </>
                ) : null}
                <Grid size={{ xs: 12 }}>
                    <BugConfigFormPanelGroup name="group" control={control} defaultValue={panelConfig.data.group} />
                </Grid>
            </BugConfigWrapper>
        </>
    );
}
