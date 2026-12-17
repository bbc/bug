jest.mock("@core/logger", () => () => ({ error: jest.fn() }));
jest.mock("@core/mongo-single", () => ({ get: jest.fn() }));

const mongoSingle = require("@core/mongo-single");
const chassisFeatures = require("./chassis-features");
const chassisIpInterfaces = require("./chassis-ipinterfaces");

describe("chassis services", () => {
    beforeEach(() => jest.clearAllMocks());

    test("returns distinct features across all cards", async () => {
        mongoSingle.get.mockResolvedValue({
            cards: [
                { value: { features: ["encoder", "ipoutput"] } },
                { value: { features: ["ipoutput", "decoder"] } },
            ],
        });

        await expect(chassisFeatures()).resolves.toEqual(["encoder", "ipoutput", "decoder"]);
        expect(mongoSingle.get).toHaveBeenCalledWith("chassisInfo");
    });

    test("returns an empty feature list when chassis data is absent", async () => {
        mongoSingle.get.mockResolvedValue(null);

        await expect(chassisFeatures()).resolves.toEqual([]);
    });

    test("maps IP interface documents to their API fields", async () => {
        mongoSingle.get.mockResolvedValue([
            {
                key: "interface-1",
                value: {
                    isManagementActive: true,
                    label: "Management",
                    name: "eth0",
                    ipv4: { ipAddress: "192.0.2.10" },
                },
            },
        ]);

        await expect(chassisIpInterfaces()).resolves.toEqual([
            {
                id: "interface-1",
                isManagementActive: true,
                label: "Management",
                name: "eth0",
                ipv4address: "192.0.2.10",
            },
        ]);
    });

    test("preserves absent IP interface data", async () => {
        mongoSingle.get.mockResolvedValue(null);

        await expect(chassisIpInterfaces()).resolves.toBeNull();
    });
});
