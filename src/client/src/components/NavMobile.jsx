import Menu from "@components/Menu";
import Toolbar from "@components/toolbars/ToolbarRouter";
import MenuIcon from "@mui/icons-material/Menu";
import { AppBar, Box, Drawer, IconButton } from "@mui/material";
import MuiToolbar from "@mui/material/Toolbar";
import { alpha } from "@mui/material/styles";
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

const NavMobile = (props) => {
    const [open, setOpen] = useState(false);
    const location = useLocation();

    useEffect(() => {
        setOpen(false);
    }, [location.pathname]);

    const handleDrawerToggle = () => {
        setOpen(!open);
    };

    return (
        <Box
            sx={{
                display: "none",
                width: "100%",
                "@media (max-width:600px)": {
                    display: "flex",
                },
            }}
        >
            <AppBar
                position="fixed"
                sx={{
                    backgroundColor: "menu.main",
                    color: (theme) => theme.palette.getContrastText(theme.palette.menu.main),
                    zIndex: 1201,
                    "& .MuiToolbar-root .MuiButton-outlinedPrimary:not(.Mui-disabled)": {
                        color: "inherit",
                        borderColor: (theme) =>
                            theme.palette.mode === "dark" ? alpha(theme.palette.text.primary, 0.3) : "currentColor",
                    },
                    "& .MuiToolbar-root .MuiButton-containedPrimary:not(.Mui-disabled)": {
                        color: "inherit",
                    },
                    "& .MuiToolbar-root .MuiIconButton-root:not(.Mui-disabled)": {
                        color: "inherit",
                    },
                    "& .MuiToolbar-root .MuiButton-root.Mui-disabled, & .MuiToolbar-root .MuiIconButton-root.Mui-disabled":
                        {
                            color: (theme) => alpha(theme.palette.getContrastText(theme.palette.menu.main), 0.5),
                        },
                    "& .MuiToolbar-root .MuiButton-outlined.Mui-disabled": {
                        borderColor: (theme) => alpha(theme.palette.getContrastText(theme.palette.menu.main), 0.3),
                    },
                }}
                elevation={1}
            >
                <MuiToolbar sx={{ paddingRight: "0px", minHeight: "52px" }}>
                    <IconButton
                        color="inherit"
                        aria-label="open drawer"
                        onClick={handleDrawerToggle}
                        edge="start"
                        sx={{
                            marginRight: "4px",
                        }}
                    >
                        <MenuIcon />
                    </IconButton>
                    <Toolbar></Toolbar>
                </MuiToolbar>
            </AppBar>
            <Drawer
                sx={{
                    "& .MuiDrawer-paper": {
                        marginTop: "52px",
                        maxWidth: "90%",
                        minWidth: "280px",
                    },
                }}
                transitionDuration={100}
                open={open}
                onClose={handleDrawerToggle}
            >
                <Menu />
            </Drawer>
            <Box
                sx={{
                    position: "relative",
                    flexGrow: 1,
                }}
            >
                {props.children}
            </Box>
        </Box>
    );
};

export default NavMobile;
