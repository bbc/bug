const express = require("express");
const request = require("supertest");

jest.mock("../../services/interface-combinedlist", () => jest.fn(async () => ([])));
jest.mock("../../services/interface-combined", () => jest.fn(async () => ({})));
jest.mock("../../services/interface-history", () => jest.fn(async () => ([])));
jest.mock("../../services/interface-lldp", () => jest.fn(async () => ([])));
jest.mock("../../services/mikrotik-interfaceenable", () => jest.fn(async () => true));
jest.mock("../../services/mikrotik-interfacedisable", () => jest.fn(async () => true));
jest.mock("../../services/mikrotik-interfaceprotect", () => jest.fn(async () => true));
jest.mock("../../services/mikrotik-interfaceunprotect", () => jest.fn(async () => true));
jest.mock("../../services/mikrotik-interfacerename", () => jest.fn(async () => true));
jest.mock("../../services/mikrotik-interfacecomment", () => jest.fn(async () => true));

const mikrotikInterfaceRename = require("../../services/mikrotik-interfacerename");
const mikrotikInterfaceComment = require("../../services/mikrotik-interfacecomment");
const router = require("./interface");

describe("interface routes", () => {
    const app = express();
    app.use(express.json());
    app.use("/", router);

    test("GET / returns success", async () => {
        const response = await request(app).get("/");
        expect(response.statusCode).toBe(200);
        expect(response.body).toHaveProperty("status", "success");
    });

    test("POST / returns success", async () => {
        const response = await request(app).post("/").send({});
        expect(response.statusCode).toBe(200);
    });

    test("GET /:interfaceId returns success", async () => {
        const response = await request(app).get("/if-1");
        expect(response.statusCode).toBe(200);
    });

    test("GET /history/:interfaceId returns success", async () => {
        const response = await request(app).get("/history/if-1");
        expect(response.statusCode).toBe(200);
    });

    test("POST /rename/:interfaceId returns success for slash-bearing names", async () => {
        const response = await request(app).post("/rename/if-1").send({ interfaceName: "uplink/port" });
        expect(response.statusCode).toBe(200);
        expect(mikrotikInterfaceRename).toHaveBeenCalledWith("if-1", "uplink/port");
    });

    test("POST /comment/:interfaceId returns success for slash-bearing comments", async () => {
        const response = await request(app).post("/comment/if-1").send({ interfaceComment: "office/desk" });
        expect(response.statusCode).toBe(200);
        expect(mikrotikInterfaceComment).toHaveBeenCalledWith("if-1", "office/desk");
    });

    test("POST /comment/:interfaceId clears comments with a blank value", async () => {
        const response = await request(app).post("/comment/if-1").send({ interfaceComment: "" });
        expect(response.statusCode).toBe(200);
        expect(mikrotikInterfaceComment).toHaveBeenCalledWith("if-1", "");
    });

    test("GET /history/:interfaceId/:start/:end returns success", async () => {
        const response = await request(app).get("/history/if-1/0/10");
        expect(response.statusCode).toBe(200);
    });

    test("ALL /lldp/:interfaceId returns success", async () => {
        const response = await request(app).post("/lldp/if-1");
        expect(response.statusCode).toBe(200);
    });

    test("GET /enable/:interfaceId returns success", async () => {
        const response = await request(app).get("/enable/if-1");
        expect(response.statusCode).toBe(200);
    });

    test("GET /disable/:interfaceId returns success", async () => {
        const response = await request(app).get("/disable/if-1");
        expect(response.statusCode).toBe(200);
    });

    test("GET /protect/:interfaceId returns success", async () => {
        const response = await request(app).get("/protect/if-1");
        expect(response.statusCode).toBe(200);
    });

    test("GET /unprotect/:interfaceId returns success", async () => {
        const response = await request(app).get("/unprotect/if-1");
        expect(response.statusCode).toBe(200);
    });
});
