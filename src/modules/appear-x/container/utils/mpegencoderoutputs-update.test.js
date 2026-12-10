jest.mock("@core/config-get", () => jest.fn());
jest.mock("@core/logger", () => () => ({ error: jest.fn(), info: jest.fn() }));
jest.mock("@utils/appearx-api", () => jest.fn());
jest.mock("@utils/mpegencoderoutput-editable", () => jest.fn());

const configGet = require("@core/config-get");
const AppearXAPI = require("@utils/appearx-api");
const isEditableOutput = require("@utils/mpegencoderoutput-editable");
const updateOutputs = require("./mpegencoderoutputs-update");

const output = (key, slot, editable = true) => ({
    key,
    slot,
    editable,
    value: { enabled: true },
});

describe("mpegencoderoutputs-update", () => {
    let api;

    beforeEach(() => {
        jest.clearAllMocks();
        configGet.mockResolvedValue({ address: "appear.example", username: "user", password: "secret" });
        api = {
            connect: jest.fn().mockResolvedValue(true),
            post: jest.fn().mockResolvedValue(true),
        };
        AppearXAPI.mockImplementation(() => api);
        isEditableOutput.mockImplementation((item) => item.editable);
    });

    test("updates outputs grouped by card and deletes removed editable outputs", async () => {
        const onCompleted = jest.fn();
        const outputs = [output("new-a", "1"), output("keep-a", "1"), output("new-b", "2")];
        const existingOutputs = [
            output("keep-a", "1"),
            output("remove-a", "1"),
            output("readonly-b", "2", false),
        ];

        await expect(updateOutputs(outputs, existingOutputs, onCompleted)).resolves.toEqual(["remove-a"]);

        expect(AppearXAPI).toHaveBeenCalledWith({
            host: "appear.example",
            username: "user",
            password: "secret",
        });
        expect(api.post).toHaveBeenNthCalledWith(1, {
            path: "board/1/api/jsonrpc",
            method: "ipGateway:1.31/output/SetOutputs",
            params: {
                data: [
                    { key: "new-a", value: { enabled: true } },
                    { key: "keep-a", value: { enabled: true } },
                ],
            },
            id: "SetOutputs",
        });
        expect(api.post).toHaveBeenNthCalledWith(2, {
            path: "board/2/api/jsonrpc",
            method: "ipGateway:1.31/output/SetOutputs",
            params: { data: [{ key: "new-b", value: { enabled: true } }] },
            id: "SetOutputs",
        });
        expect(api.post).toHaveBeenNthCalledWith(3, {
            path: "board/1/api/jsonrpc",
            method: "ipGateway:1.31/output/DeleteOutputs",
            params: { ids: ["remove-a"] },
            id: "DeleteOutputs",
        });
        expect(onCompleted.mock.calls.map(([message]) => message)).toEqual([
            "outputs updated on card 1",
            "outputs updated on card 2",
            "outputs deleted on card 1",
        ]);
    });

    test("stops and reports the card operation when the device rejects an update", async () => {
        api.post.mockResolvedValue(false);
        const onCompleted = jest.fn();

        await expect(updateOutputs([output("new-a", "1")], [], onCompleted))
            .rejects.toThrow("Failed to update outputs on card 1: Device did not confirm the output update");
        expect(onCompleted).not.toHaveBeenCalled();
        expect(api.post).toHaveBeenCalledTimes(1);
    });

    test("rejects missing configuration before connecting", async () => {
        configGet.mockResolvedValue(null);

        await expect(updateOutputs([], [])).rejects.toThrow(
            "Failed to connect to the device for outputs: Device configuration is unavailable"
        );
        expect(api.connect).not.toHaveBeenCalled();
    });
});
