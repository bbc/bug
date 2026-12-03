import { useParams } from "react-router-dom";
import Interface from "../components/Interface";

export default function InterfacePanel() {
    const params = useParams();

    return <Interface panelId={params.panelId} interfaceId={params.interfaceId} />;
}
