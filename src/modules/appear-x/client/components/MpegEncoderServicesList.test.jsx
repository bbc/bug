import { render, screen } from "@testing-library/react";
import BugApiTable from "@core/BugApiTable";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MpegEncoderServicesList from "./MpegEncoderServicesList";

vi.mock("@core/BugApiTable", () => ({ default: vi.fn(() => null) }));
vi.mock("@core/BugCustomDialog", () => ({ useBugCustomDialog: () => ({ customDialog: vi.fn() }) }));
vi.mock("@core/BugRenameDialog", () => ({ useBugRenameDialog: () => ({ renameDialog: vi.fn() }) }));
vi.mock("@hooks/ForceRefresh", () => ({ useForceRefresh: () => [0, vi.fn()] }));
vi.mock("@hooks/Interval", () => ({ useInterval: vi.fn() }));
vi.mock("@utils/Snackbar", () => ({ useAlert: () => vi.fn() }));
vi.mock("react-router-dom", () => ({ useNavigate: () => vi.fn() }));

const output = {
    key: "output-1",
    interfaces: [
        { interfaceId: "interface-3", interfaceName: "D3", address: "239.1.1.1", port: 5000 },
        { interfaceId: "interface-4", interfaceName: "D4", address: "239.1.1.2", port: 5001 },
    ],
};

const renderOutputs = (item) => {
    render(<MpegEncoderServicesList panelId="panel-1" />);
    const { columns } = vi.mocked(BugApiTable).mock.calls[0][0];
    return render(<>{columns.find((column) => column.title === "Outputs").content(item)}</>);
};

describe("MpegEncoderServicesList Outputs", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it.each([
        ["unknown", { outputsKnown: false, outputs: [output] }],
        ["empty", { outputsKnown: true, outputs: [] }],
    ])("leaves the cell blank when outputs are %s", (_state, item) => {
        const { container } = renderOutputs(item);

        expect(container).toBeEmptyDOMElement();
    });

    it("still renders known outputs with chassis interface labels, addresses and ports", () => {
        renderOutputs({ outputsKnown: true, outputs: [output] });

        expect(screen.getByRole("rowheader", { name: "D3:" })).toBeInTheDocument();
        expect(screen.getByRole("rowheader", { name: "D4:" })).toBeInTheDocument();
        expect(screen.getByText("239.1.1.1")).toBeInTheDocument();
        expect(screen.getByText(":5000")).toBeInTheDocument();
        expect(screen.getByText("239.1.1.2")).toBeInTheDocument();
        expect(screen.getByText(":5001")).toBeInTheDocument();
    });
});
