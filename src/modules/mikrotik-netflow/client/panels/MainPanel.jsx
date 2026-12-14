import BugPanelTabbedForm from "@core/BugPanelTabbedForm";
import DevicesTable from "./DevicesTable";
import Overview from "./Overview";

export default function MainPanel({ panelId }) {
    return (
        <BugPanelTabbedForm
            labels={["Overview", "Devices"]}
            fullHeight={true}
            content={[
                <Overview panelId={panelId} key="overview" />,
                <DevicesTable panelId={panelId} key="connections" />,
            ]}
        ></BugPanelTabbedForm>
    );
}
