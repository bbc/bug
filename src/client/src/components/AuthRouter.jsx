import PageLogin from "@components/pages/PageLogin";
import PageRouter from "@components/pages/PageRouter";
import BugLoading from "@core/BugLoading";
import PanelListHandler from "@data/PanelListHandler";
import SettingsHandler from "@data/SettingsHandler";
import { useSelector } from "react-redux";
import { BrowserRouter } from "react-router-dom";

const AuthRouter = () => {
    const user = useSelector((state) => state.user);
    const strategies = useSelector((state) => state.strategies);

    // strategies first. If they're not loaded then wait
    if (strategies.status !== "success") {
        return <BugLoading />;
    }

    const enabledStrategiesCount = strategies.data.filter((eachStrategy) => eachStrategy.enabled).length;

    if (enabledStrategiesCount > 0) {
        if (user.status === "idle") {
            return <BugLoading />;
        }
        if (user.data?.id == null || !user.data.enabled) {
            return <PageLogin />;
        }
    }

    // Start private subscriptions only after login or in intentional no-login mode.
    return (
        <BrowserRouter>
            <SettingsHandler />
            <PanelListHandler />
            <PageRouter />
        </BrowserRouter>
    );
};

export default AuthRouter;
