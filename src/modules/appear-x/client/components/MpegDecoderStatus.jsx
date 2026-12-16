import BugLoading from "@core/BugLoading";
import BugStatusBlockContainer from "@core/BugStatusBlockContainer";
import { useApiPoller } from "@hooks/ApiPoller";

export default function MpegDecoderStatus({ panelId, serviceId }) {
    const codecstatus = useApiPoller({
        url: `/container/${panelId}/mpegdecoderservice/status/${encodeURIComponent(panelId)}/${encodeURIComponent(
            serviceId
        )}`,
        interval: 2000,
    });

    if (codecstatus.status === "loading" || codecstatus.status === "idle") {
        return <BugLoading />;
    }

    return <BugStatusBlockContainer items={codecstatus.data} />;
}
