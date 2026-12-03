import { useParams, useSearchParams } from "react-router-dom";
import Router from "../components/Router";

export default function EditPanel() {
    const params = useParams();
    const [searchParams] = useSearchParams();

    return (
        <Router
            panelId={params.panelId}
            sourceGroup={searchParams.get("sourceGroup") ?? ""}
            destinationGroup={searchParams.get("destinationGroup") ?? ""}
            editMode
        />
    );
}
