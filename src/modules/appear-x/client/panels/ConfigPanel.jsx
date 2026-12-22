import BugConfigFormChipInput from "@core/BugConfigFormChipInput";
import BugConfigFormPanelGroup from "@core/BugConfigFormPanelGroup";
import BugConfigFormPanelSelect from "@core/BugConfigFormPanelSelect";
import BugConfigFormPasswordTextField from "@core/BugConfigFormPasswordTextField";
import BugConfigFormSelect from "@core/BugConfigFormSelect";
import BugConfigFormTextField from "@core/BugConfigFormTextField";
import BugConfigWrapper from "@core/BugConfigWrapper";
import BugLoading from "@core/BugLoading";
import { useConfigFormHandler } from "@hooks/ConfigFormHandler";
import { Grid } from "@mui/material";
import { useSelector } from "react-redux";

export default function ConfigPanel() {
    const panelConfig = useSelector((state) => state.panelConfig);

    const { handleSubmit, control, errors, validateServer, validationResults } = useConfigFormHandler({
        panelId: panelConfig.data.id,
    });

    if (panelConfig.status === "loading") {
        return <BugLoading />;
    }

    if (panelConfig.status !== "success") {
        return null;
    }

    return (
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
                <BugConfigFormPanelGroup name="group" control={control} defaultValue={panelConfig.data.group} />
            </Grid>
            <Grid size={{ xs: 12 }}>
                <BugConfigFormTextField
                    name="address"
                    control={control}
                    rules={{ required: true }}
                    fullWidth
                    error={errors.address}
                    validationResult={validationResults.address}
                    defaultValue={panelConfig.data.address}
                    supportsValidation
                    onChange={(event) => validateServer(event, "address", [], { clearFields: ["username", "password"] })}
                    label="IP Address or FQDN"
                />
            </Grid>
            <Grid size={{ xs: 6 }}>
                <BugConfigFormTextField
                    name="username"
                    control={control}
                    rules={{ required: true }}
                    fullWidth
                    error={errors?.username}
                    validationResult={validationResults.username}
                    defaultValue={panelConfig.data.username}
                    supportsValidation
                    onChange={(event) => validateServer(event, "username", ["address", "password"])}
                    label="Username"
                />
            </Grid>

            <Grid size={{ xs: 6 }}>
                <BugConfigFormPasswordTextField
                    name="password"
                    control={control}
                    rules={{ required: true }}
                    fullWidth
                    error={errors?.password}
                    validationResult={validationResults.password}
                    defaultValue={panelConfig.data.password}
                    supportsValidation
                    onChange={(event) => validateServer(event, "password", ["address", "username"])}
                    label="Password"
                />
            </Grid>
            <Grid size={{ xs: 12 }}>
                <BugConfigFormSelect
                    name="defaultQos"
                    label="Default QoS (DSCP)"
                    control={control}
                    defaultValue={panelConfig.data.defaultQos}
                    options={Array.from({ length: 64 }, (_, id) => ({ id, label: String(id) }))}
                    helperText="Applied to newly created encoder IP outputs only"
                />
            </Grid>
            <Grid size={{ xs: 12 }}>
                <BugConfigFormPanelSelect
                    name="codecSource"
                    label="Codec Database Source"
                    control={control}
                    defaultValue={panelConfig.data.codecSource}
                    error={errors.codecSource}
                    helperText="Optional source of encoder output destinations"
                    capability="codec-db"
                />
            </Grid>
            <Grid size={{ xs: 12 }}>
                <BugConfigFormChipInput
                    name="ignoredAlarms"
                    label="Alarms to ignore"
                    control={control}
                    defaultValue={panelConfig.data.ignoredAlarms}
                    sort={true}
                    error={errors.ignoredAlarms}
                    helperText="Use phrases or words - partial matches is ok"
                    fullWidth
                />
            </Grid>
        </BugConfigWrapper>
    );
}
