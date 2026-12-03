import { useParams, useSearchParams } from "react-router-dom";
import Router from "../components/Router";

export default function MainPanel(props) {
    const { panelId } = useParams();
    const [searchParams] = useSearchParams();
    return (
        <>
            <Router
                panelId={panelId}
                sourceGroup={searchParams.get("sourceGroup") ?? ""}
                destinationGroup={searchParams.get("destinationGroup") ?? ""}
            />
        </>
    );
}
