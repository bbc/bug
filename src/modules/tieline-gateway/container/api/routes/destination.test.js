const express = require("express");
const request = require("supertest");

jest.mock("@services/destination-update", () => jest.fn(async () => true));

const router = require("./destination");

describe("destination routes", () => {
    const app = express();
    app.use(express.json());
    app.use("/", router);

    test("PUT / returns success", async () => {
        const response = await request(app).put("/").send({
            programHandle: "prg-1",
            groupId: "1",
            connectionId: "2",
            updateParams: {},
        });
        expect(response.statusCode).toBe(200);
        expect(response.body).toHaveProperty("status", "success");
    });
});
