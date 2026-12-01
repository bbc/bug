import BugColorPicker from "@core/BugColorPicker";
import BugConfigFormPanelGroup from "@core/BugConfigFormPanelGroup";
import BugConfigFormTextField from "@core/BugConfigFormTextField";
import BugConfigWrapper from "@core/BugConfigWrapper";
import BugLoading from "@core/BugLoading";
import { useConfigFormHandler } from "@hooks/ConfigFormHandler";
import { Grid, Typography } from "@mui/material";
import { Controller } from "react-hook-form";
import { useSelector } from "react-redux";
import moduleDefinition from "../../module.json";

export default function ConfigPanel() {
    const panelConfig = useSelector((state) => state.panelConfig);

    const { handleSubmit, control, errors } = useConfigFormHandler({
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
                    name="url"
                    control={control}
                    fullWidth
                    error={errors.url}
                    defaultValue={panelConfig.data.url}
                    label="URL"
                />
            </Grid>
            <Grid size={{ xs: 12 }}>
                <Typography>Background Color</Typography>
                <Controller
                    name="backgroundColor"
                    control={control}
                    defaultValue={panelConfig.data.backgroundColor ?? moduleDefinition.defaultconfig.backgroundColor}
                    render={({ field: { onChange, value } }) => (
                        <BugColorPicker color={value} onColorChange={(color) => onChange(color.hex)} />
                    )}
                />
                <Typography variant="body2" color="text.secondary">
                    Visible through transparent areas of the embedded page.
                </Typography>
            </Grid>
        </BugConfigWrapper>
    );
}
