jest.mock("@core/config-get", () => jest.fn());
jest.mock("@core/logger", () => () => ({ error: jest.fn() }));
jest.mock("axios", () => ({ get: jest.fn() }));

const axios = require("axios");
const configGet = require("@core/config-get");
const getThumbnail = require("./thumb-get");

describe("thumb-get", () => {
    beforeEach(() => jest.clearAllMocks());

    test("fetches and returns the thumbnail as a buffer", async () => {
        configGet.mockResolvedValue({ address: "appear.example" });
        axios.get.mockResolvedValue({ data: Buffer.from("image-data") });

        const result = await getThumbnail("mmi", "2");

        expect(Buffer.isBuffer(result)).toBe(true);
        expect(result.toString()).toBe("image-data");
        expect(axios.get).toHaveBeenCalledWith(
            "https://appear.example/board/mmi/ui/thumbs/sdi_2.png",
            expect.objectContaining({ responseType: "arraybuffer" })
        );
    });

    test("returns false when the device is not configured", async () => {
        configGet.mockResolvedValue(null);

        await expect(getThumbnail("mmi", "2")).resolves.toBe(false);
        expect(axios.get).not.toHaveBeenCalled();
    });

    test("propagates request failures", async () => {
        const error = new Error("request failed");
        configGet.mockResolvedValue({ address: "appear.example" });
        axios.get.mockRejectedValue(error);

        await expect(getThumbnail("mmi", "2")).rejects.toBe(error);
    });
});
