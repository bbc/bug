const express = require("express");
const request = require("supertest");

jest.mock("@services/interface-list", () => jest.fn(async () => ([])));
jest.mock("@services/interface-get", () => jest.fn(async () => ({})));
jest.mock("@services/interface-getfdb", () => jest.fn(async () => ([])));
jest.mock("@services/interface-history", () => jest.fn(async () => ([])));
jest.mock("@services/interface-enable", () => jest.fn(async () => true));
jest.mock("@services/interface-disable", () => jest.fn(async () => true));
jest.mock("@services/interface-protect", () => jest.fn(async () => true));
jest.mock("@services/interface-unprotect", () => jest.fn(async () => true));
jest.mock("@services/interface-setvlantrunk", () => jest.fn(async () => true));
jest.mock("@services/interface-setvlanaccess", () => jest.fn(async () => true));
jest.mock("@services/interface-rename", () => jest.fn(async () => true));
jest.mock("@services/interface-poe", () => jest.fn(async () => true));

const router = require("./interface");

describe("interface routes", () => {
    const app = express();
    app.use(express.json());
    app.use("/", router);

    test("ALL / returns success", async () => {
        const response = await request(app).post("/").send({});
        expect(response.statusCode).toBe(200);
        expect(response.body).toHaveProperty("status", "success");
    });

    test("GET /details?interfaceId returns success", async () => {
        const response = await request(app).get("/details?interfaceId=Ethernet1%2F1");
        expect(response.statusCode).toBe(200);
    });

    test("ALL /fdb?interfaceId returns success", async () => {
        const response = await request(app).post("/fdb?interfaceId=Ethernet1%2F1").send({});
        expect(response.statusCode).toBe(200);
    });

    test("GET /history/:start/:end?interfaceId returns success", async () => {
        const response = await request(app).get("/history/1000/2000?interfaceId=Ethernet1%2F1");
        expect(response.statusCode).toBe(200);
    });

    test("POST /rename with interfaceId and interfaceName returns success", async () => {
        const response = await request(app).post("/rename").send({
            interfaceId: "Ethernet1/1",
            interfaceName: "name",
        });
        expect(response.statusCode).toBe(200);
    });

    test("POST /setvlantrunk with interfaceId returns success", async () => {
        const response = await request(app).post("/setvlantrunk").send({
            interfaceId: "Ethernet1/1",
            untaggedVlan: 1,
            taggedVlans: [2, 3],
        });
        expect(response.statusCode).toBe(200);
    });

    test("POST /setvlanaccess with interfaceId returns success", async () => {
        const response = await request(app).post("/setvlanaccess").send({
            interfaceId: "Ethernet1/1",
            untaggedVlan: 10,
        });
        expect(response.statusCode).toBe(200);
    });

    test("POST /enablepoe with interfaceId returns success", async () => {
        const response = await request(app).post("/enablepoe").send({ interfaceId: "Ethernet1/1" });
        expect(response.statusCode).toBe(200);
    });

    test("POST /disablepoe with interfaceId returns success", async () => {
        const response = await request(app).post("/disablepoe").send({ interfaceId: "Ethernet1/1" });
        expect(response.statusCode).toBe(200);
    });

    test("POST /enable with interfaceId returns success", async () => {
        const response = await request(app).post("/enable").send({ interfaceId: "Ethernet1/1" });
        expect(response.statusCode).toBe(200);
    });

    test("POST /disable with interfaceId returns success", async () => {
        const response = await request(app).post("/disable").send({ interfaceId: "Ethernet1/1" });
        expect(response.statusCode).toBe(200);
    });

    test("POST /protect with interfaceId returns success", async () => {
        const response = await request(app).post("/protect").send({ interfaceId: "Ethernet1/1" });
        expect(response.statusCode).toBe(200);
    });

    test("POST /unprotect with interfaceId returns success", async () => {
        const response = await request(app).post("/unprotect").send({ interfaceId: "Ethernet1/1" });
        expect(response.statusCode).toBe(200);
    });
});
