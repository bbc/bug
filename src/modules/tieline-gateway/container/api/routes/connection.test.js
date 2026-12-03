const express = require("express");
const request = require("supertest");

jest.mock("@services/connection-connect", () => jest.fn(async () => true));
jest.mock("@services/connection-disconnect", () => jest.fn(async () => true));
jest.mock("@services/connection-liststatistics", () => jest.fn(async () => ([])));
jest.mock("@services/connection-list", () => jest.fn(async () => ([])));
jest.mock("@services/connection-get", () => jest.fn(async () => ({})));

const router = require("./connection");

describe("connection routes", () => {
    const app = express();
    app.use(express.json());
    app.use("/", router);

    test("POST /connect returns success", async () => {
        expect((await request(app).post("/connect").send({ connectionId: "1" })).statusCode).toBe(200);
    });
    test("POST /disconnect returns success", async () => {
        expect((await request(app).post("/disconnect").send({ connectionId: "1" })).statusCode).toBe(200);
    });
    test("ALL /statistics/ returns success", async () => { expect((await request(app).post("/statistics/")).statusCode).toBe(200); });
    test("ALL / returns success", async () => { expect((await request(app).post("/")).statusCode).toBe(200); });
    test("GET /by-id returns success", async () => {
        expect((await request(app).get("/by-id?connectionId=1")).statusCode).toBe(200);
    });
});
