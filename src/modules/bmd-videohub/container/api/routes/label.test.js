const express = require("express");
const request = require("supertest");

jest.mock("@services/videohub-setlabel", () => jest.fn(async () => true));
jest.mock("@services/videohub-setlabels", () => jest.fn(async () => true));
jest.mock("@services/videohub-getlabels", () => jest.fn(async () => true));
jest.mock("@services/videohub-getinputlabel", () => jest.fn(async () => true));
jest.mock("@services/videohub-getoutputlabel", () => jest.fn(async () => true));

const videohubSetLabel = require("@services/videohub-setlabel");
const router = require("./label");

describe("label routes", () => {
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
        req.workers = {};
        next();
    });
    app.use("/", router);

    test("GET /label/ returns success", async () => {
        const response = await request(app).get("/label/");
        expect(response.statusCode).toBe(200);
        expect(response.body).toHaveProperty("status", "success");
    });

    test("GET /label/getsource/:index returns success", async () => {
        const response = await request(app).get("/label/getsource/1");
        expect(response.statusCode).toBe(200);
        expect(response.body).toHaveProperty("status", "success");
    });

    test("GET /label/getdestination/:index returns success", async () => {
        const response = await request(app).get("/label/getdestination/1");
        expect(response.statusCode).toBe(200);
        expect(response.body).toHaveProperty("status", "success");
    });

    test("POST /setlabel/:index/:type sends label in request body", async () => {
        const response = await request(app).post("/setlabel/1/output").send({ label: "Cam/West" });
        expect(response.statusCode).toBe(200);
        expect(response.body).toHaveProperty("status", "success");
        expect(videohubSetLabel).toHaveBeenCalledWith("1", "output", "Cam/West");
    });

    test("POST /setmultiplelabels returns success", async () => {
        const response = await request(app).post("/setmultiplelabels").send({});
        expect(response.statusCode).toBe(200);
        expect(response.body).toHaveProperty("status", "success");
    });
});
