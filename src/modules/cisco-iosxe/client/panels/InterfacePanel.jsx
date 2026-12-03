import { Navigate, useParams, useSearchParams } from "react-router-dom";
import Interface from "../components/Interface";

export default function InterfacePanel() {
    const params = useParams();
    const [searchParams] = useSearchParams();
    const interfaceId = searchParams.get("interfaceId");

    if (!interfaceId) {
        return <Navigate to={`/panel/${params.panelId}`} replace />;
    }

    return <Interface panelId={params.panelId} interfaceId={interfaceId} />;
}
