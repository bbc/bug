const express = require("express");
const request = require("supertest");

jest.mock("@services/group-connect", () => jest.fn(async () => true));
jest.mock("@services/group-disconnect", () => jest.fn(async () => true));
jest.mock("@services/group-liststatistics", () => jest.fn(async () => ([])));
jest.mock("@services/group-getstatistics", () => jest.fn(async () => ({})));

const router = require("./group");

describe("group routes", () => {
    const app = express();
    app.use(express.json());
    app.use("/", router);

    test("POST /connect returns success", async () => {
        expect((await request(app).post("/connect").send({ groupId: "1" })).statusCode).toBe(200);
    });
    test("POST /disconnect returns success", async () => {
        expect((await request(app).post("/disconnect").send({ groupId: "1" })).statusCode).toBe(200);
    });
    test("GET /statistics/ returns success", async () => { expect((await request(app).get("/statistics/")).statusCode).toBe(200); });
    test("GET /statistics/group returns success", async () => {
        expect((await request(app).get("/statistics/group?groupId=1")).statusCode).toBe(200);
    });
});
