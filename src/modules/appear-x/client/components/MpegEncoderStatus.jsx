import BugLoading from "@core/BugLoading";
import BugStatusBlockContainer from "@core/BugStatusBlockContainer";
import { useApiPoller } from "@hooks/ApiPoller";

export default function MpegEncoderStatus({ panelId, serviceId }) {
    const codecstatus = useApiPoller({
        url: `/container/${panelId}/mpegencoderservice/status/${encodeURIComponent(panelId)}/${encodeURIComponent(
            serviceId
        )}`,
        interval: 2000,
    });

    if (codecstatus.status === "loading" || codecstatus.status === "idle") {
        return <BugLoading />;
    }

    return <BugStatusBlockContainer items={codecstatus.data} />;
}
