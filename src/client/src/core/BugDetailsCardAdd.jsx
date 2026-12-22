import AddIcon from "@mui/icons-material/Add";
import { Card, IconButton, Typography } from "@mui/material";
export default function BugDetailsCard({ width, sx = {}, onAdd, label, disabled, ...props }) {
    return (
        <Card
            sx={{
                minWidth: 300,
                textAlign: "center",
                color: "text.secondary",
                position: "relative",
                marginBottom: "8px",
                padding: "8px",
                ...sx,
            }}
            {...props}
        >
            <IconButton
                disabled={disabled}
                onClick={onAdd}
                sx={{ gap: label ? 1 : 0, borderRadius: label ? "4px" : undefined }}
            >
                <AddIcon />
                {label && (
                    <Typography component="span" variant="body2">
                        {label}
                    </Typography>
                )}
            </IconButton>
        </Card>
    );
}
