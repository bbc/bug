const express = require("express");
const request = require("supertest");

const mockDeviceRoute = jest.fn(async () => true);
jest.mock("@services/device-route", () => (...args) => mockDeviceRoute(...args));

const router = require("./route");

describe("route routes", () => {
    const app = express();
    app.use(express.json());
    app.use("/", router);

    beforeEach(() => {
        mockDeviceRoute.mockClear();
    });

    test("POST /:destinationIndex/:sourceIndex returns success", async () => {
        const response = await request(app).post("/3/8").send({
            destinationDevice: "dest/a",
            sourceDevice: "source/a",
        });
        expect(response.statusCode).toBe(200);
        expect(response.body).toHaveProperty("status", "success");
        expect(mockDeviceRoute).toHaveBeenCalledWith("dest/a", 3, "source/a", 8);
    });
});
