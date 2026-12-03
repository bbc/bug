import BugItemMenu from "@components/BugItemMenu";
import { useSortable } from "@dnd-kit/sortable";
import { Box, Button } from "@mui/material";
import { useTheme } from "@mui/material/styles";
export default function BugRouterGroupButton({
    buttonColor = null,
    draggable = false,
    editMode = false,
    id,
    item,
    menuItems,
    onClick,
    primaryLabel,
    selected = false,
    sx = {},
    wide = false,
}) {
    const theme = useTheme();
    const darkMode = theme.palette.mode === "dark";
    const defaultBackground = darkMode ? "tertiary.main" : "background.default";
    const defaultHover = darkMode ? "tertiary.hover" : "background.accent";
    const selectedHover = darkMode ? "primary.hover" : "primary.dark";
    const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: id });

    const transformString = null;

    const style = {
        transform: transformString,
        transition,
    };

    if (transform?.x) {
        style.transform = `translateX(${Math.round(transform?.x)}px)`;
        style.zIndex = 9999;
        style.backgroundColor = theme.palette.background.paper;
    }

    let borderColor = "rgba(136, 136, 136, 0.5)";
    if (editMode && selected) {
        borderColor = "#33b77a";
    }

    const extraProps = draggable ? { ...attributes, ...listeners, style: style } : {};

    return (
        <Button
            component="div"
            ref={setNodeRef}
            {...extraProps}
            sx={{
                backgroundColor: editMode
                    ? "none"
                    : buttonColor
                      ? `${buttonColor}.main`
                      : selected
                        ? "primary.main"
                        : defaultBackground,
                margin: "4px",
                flexDirection: "row",
                justifyContent: editMode ? "space-between" : "center",
                width: wide ? "160px" : "128px",
                height: "48px",
                "@media (max-width:800px)": {
                    height: "36px",
                    width: "92px",
                },
                padding: "0px 5px",
                borderColor: borderColor,
                textAlign: "center",
                color:
                    darkMode
                        ? "#fff"
                        : !editMode && selected && !buttonColor
                          ? theme.palette.getContrastText(theme.palette.primary.main)
                          : "text.primary",
                cursor: editMode ? (draggable ? "move" : "default") : "pointer",
                "&:hover": {
                    backgroundColor: editMode
                        ? "inherit"
                        : buttonColor
                          ? `${buttonColor}.dark`
                          : selected
                            ? selectedHover
                            : defaultHover,
                },
                ...sx,
            }}
            onClick={onClick}
            variant="outlined"
            color="secondary"
        >
            <Box
                sx={{
                    textOverflow: "ellipsis",
                    overflow: "hidden",
                    whiteSpace: "nowrap",
                    "@media (max-width:800px)": {
                        fontSize: 12,
                    },
                    paddingLeft: editMode ? "10px" : "0px",
                }}
            >
                {primaryLabel}
            </Box>
            {editMode && menuItems && <BugItemMenu item={item} menuItems={menuItems} />}
        </Button>
    );
}
