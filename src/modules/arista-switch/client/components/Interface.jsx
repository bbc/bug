import BugPanelTabbedForm from "@core/BugPanelTabbedForm";
import { useNavigate } from "react-router-dom";
import InterfaceTabDetails from "./InterfaceTabDetails";
import InterfaceTabDevices from "./InterfaceTabDevices";
import InterfaceTabNeighbors from "./InterfaceTabNeighbors";
import InterfaceTabStatistics from "./InterfaceTabStatistics";

export default function Interface({ panelId, interfaceId }) {
    const navigate = useNavigate();
    const interfaceQuery = `?${new URLSearchParams({ interfaceId })}`;

    const handleBackClicked = () => {
        navigate(`/panel/${panelId}`);
    };

    return (
        <BugPanelTabbedForm
            onClose={handleBackClicked}
            labels={["Details", "Statistics", "Neighbor", "Devices"]}
            locations={[
                `/panel/${panelId}/interface/details${interfaceQuery}`,
                `/panel/${panelId}/interface/statistics${interfaceQuery}`,
                `/panel/${panelId}/interface/neighbor${interfaceQuery}`,
                `/panel/${panelId}/interface/devices${interfaceQuery}`,
            ]}
            content={[
                <InterfaceTabDetails panelId={panelId} interfaceId={interfaceId} key="details" />,
                <InterfaceTabStatistics panelId={panelId} interfaceId={interfaceId} key="statistics" />,
                <InterfaceTabNeighbors panelId={panelId} interfaceId={interfaceId} key="neighbors" />,
                <InterfaceTabDevices panelId={panelId} interfaceId={interfaceId} key="devices" />,
            ]}
        ></BugPanelTabbedForm>
    );
}
