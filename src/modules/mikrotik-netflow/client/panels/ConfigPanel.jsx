import BugConfigFormPanelGroup from "@core/BugConfigFormPanelGroup";
import BugConfigFormPasswordTextField from "@core/BugConfigFormPasswordTextField";
import BugConfigFormTextField from "@core/BugConfigFormTextField";
import BugConfigWrapper from "@core/BugConfigWrapper";
import BugLoading from "@core/BugLoading";
import { useConfigFormHandler } from "@hooks/ConfigFormHandler";
import { Grid } from "@mui/material";
import { useSelector } from "react-redux";
import BugConfigFormChipInput from "@core/BugConfigFormChipInput";

export default function ConfigPanel() {
    const panelConfig = useSelector((state) => state.panelConfig);

    if (panelConfig.status === "loading") {
        return <BugLoading />;
    }

    if (panelConfig.status !== "success") {
        return null;
    }

    const { register, handleSubmit, control, errors, validateServer, messages, validationResults } =
        useConfigFormHandler({
            panelId: panelConfig.data.id,
        });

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

                <Grid size={{ xs: 12, md: 6 }}>
                    <BugConfigFormPanelGroup name="group" control={control} defaultValue={panelConfig.data.group} />
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                    <BugConfigFormTextField
                        name="address"
                        control={control}
                        rules={{ required: true }}
                        fullWidth
                        error={errors.address}
                        validationResult={validationResults.address}
                        defaultValue={panelConfig.data.address}
                        supportsValidation
                        onChange={(event) => validateServer(event, "address")}
                        label="IP Address"
                    />
                </Grid>

                <Grid size={{ xs: 12, lg: 6 }}>
                    <BugConfigFormChipInput
                        name="internalNetworks"
                        label="Internal Networks in CIDR format"
                        control={control}
                        rules={{ required: true }}
                        defaultValue={panelConfig.data.internalNetworks}
                        sort={true}
                        error={errors.internalNetworks}
                        fullWidth
                    />
                </Grid>

                <Grid size={{ xs: 12, lg: 6 }}>
                    <BugConfigFormTextField
                        name="username"
                        control={control}
                        rules={{ required: true }}
                        fullWidth
                        error={errors.username}
                        validationResult={validationResults.username}
                        defaultValue={panelConfig.data.username}
                        supportsValidation
                        onChange={(event) => validateServer(event, "username", ["address", "password"])}
                        label="Username"
                    />
                </Grid>

                <Grid size={{ xs: 12, lg: 6 }}>
                    <BugConfigFormPasswordTextField
                        name="password"
                        control={control}
                        rules={{ required: true }}
                        fullWidth
                        error={errors.password}
                        validationResult={validationResults.password}
                        defaultValue={panelConfig.data.password}
                        supportsValidation
                        onChange={(event) => validateServer(event, "username", ["address", "password"])}
                        label="Password"
                    />
                </Grid>
            </BugConfigWrapper>
        </>
    );
}
