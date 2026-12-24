import io from "@utils/io";
import { useSnackbar } from "notistack";
import { useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { faviconNotification } from "./FaviconNotification";
import { setUseSnackbarRef } from "./snackHelpers"; // Import the setter

// Each login needs a fresh handshake, even though this socket instance is reused.
const alert = io("/alert", { autoConnect: false, forceNew: true });

const InnerSnackbarConfigurator = (props) => {
    props.setUseSnackbarRef(useSnackbar());
    return null;
};

export function SnackbarConfigurator() {
    const { enqueueSnackbar, closeSnackbar } = useSnackbar();
    const user = useSelector((state) => state.user);
    const strategies = useSelector((state) => state.strategies);
    const settings = useSelector((state) => state.settings);
    const wasEnabled = useRef(false);
    const notificationsEnabled =
        strategies.status === "success" &&
        (!strategies.data.some((strategy) => strategy.enabled) ||
            (user.status === "success" && user.data?.id != null && user.data.enabled));

    useEffect(() => {
        if (!notificationsEnabled && settings.data?.title) {
            faviconNotification.setOptions({ title: settings.data.title });
        }
    }, [notificationsEnabled, settings.data?.title]);

    useEffect(() => {
        if (!notificationsEnabled) {
            if (wasEnabled.current) closeSnackbar();
            wasEnabled.current = false;
            faviconNotification.clear();
            return;
        }

        wasEnabled.current = true;
        const handleEvent = (payload) => {
            enqueueSnackbar(payload?.message, payload?.options);
        };
        alert.on("event", handleEvent);
        alert.connect();
        return () => {
            alert.off("event", handleEvent);
            alert.disconnect();
        };
    }, [notificationsEnabled, enqueueSnackbar, closeSnackbar]);

    return <InnerSnackbarConfigurator setUseSnackbarRef={setUseSnackbarRef} />;
}

export const useAlert = () => {
    const { enqueueSnackbar } = useSnackbar();
    const user = useSelector((state) => state?.user);
    const panelConfig = useSelector((state) => state?.panelConfig);

    return (message, options) => {
        if (alert.connected) {
            alert.emit("event", {
                message,
                userId: user?.data?.id,
                panelId: panelConfig?.data?.id,
                options,
            });
        }
        const localOptions = { ...options };
        delete localOptions.broadcast;
        enqueueSnackbar(message, localOptions);
    };
};
