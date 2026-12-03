import BugPanelTabbedForm from "@core/BugPanelTabbedForm";
import { useNavigate } from "react-router-dom";
import InterfaceTabDetails from "./InterfaceTabDetails";
import InterfaceTabEthernet from "./InterfaceTabEthernet";
import InterfaceTabHardware from "./InterfaceTabHardware";
import InterfaceTabNeighbors from "./InterfaceTabNeighbors";
import InterfaceTabStatistics from "./InterfaceTabStatistics";

export default function Interface({ panelId, interfaceId }) {
    const navigate = useNavigate();
    const encodedInterfaceId = encodeURIComponent(interfaceId);

    const handleBackClicked = () => {
        navigate(`/panel/${panelId}`);
    };

    return (
        <BugPanelTabbedForm
            onClose={handleBackClicked}
            labels={["Details", "Ethernet", "Statistics", "Neighbors", "Hardware"]}
            locations={[
                `/panel/${panelId}/interface/${encodedInterfaceId}/details`,
                `/panel/${panelId}/interface/${encodedInterfaceId}/ethernet`,
                `/panel/${panelId}/interface/${encodedInterfaceId}/statistics`,
                `/panel/${panelId}/interface/${encodedInterfaceId}/neighbors`,
                `/panel/${panelId}/interface/${encodedInterfaceId}/hardware`,
            ]}
            content={[
                <InterfaceTabDetails panelId={panelId} interfaceId={interfaceId} key="details" />,
                <InterfaceTabEthernet panelId={panelId} interfaceId={interfaceId} key="ethernet" />,
                <InterfaceTabStatistics panelId={panelId} interfaceId={interfaceId} key="statistics" />,
                <InterfaceTabNeighbors panelId={panelId} interfaceId={interfaceId} key="neighbors" />,
                <InterfaceTabHardware panelId={panelId} interfaceId={interfaceId} key="hardware" />,
            ]}
        ></BugPanelTabbedForm>
    );
}
