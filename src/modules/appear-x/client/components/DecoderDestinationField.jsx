import BugTextField from "@core/BugTextField";
import UndoIcon from "@mui/icons-material/Undo";
import { IconButton, InputAdornment } from "@mui/material";

export default function DecoderDestinationField({ interfaceAddress, onChange, pathName, disabled, ...props }) {
    const label = `Use interface IP address for path ${pathName}`;

    return (
        <BugTextField
            {...props}
            disabled={disabled}
            onChange={(event) => onChange(event.target.value)}
            InputProps={{
                endAdornment: (
                    <InputAdornment position="end">
                        <IconButton
                            aria-label={label}
                            title={label}
                            disabled={disabled || !interfaceAddress}
                            onClick={() => onChange(interfaceAddress)}
                            size="small"
                        >
                            <UndoIcon fontSize="small" />
                        </IconButton>
                    </InputAdornment>
                ),
            }}
        />
    );
}
