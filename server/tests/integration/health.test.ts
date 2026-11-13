import request from "supertest";
import { describe, it, expect } from "vitest";
import app from "../../src/app";

describe("GET /api/health", () => {
  it("replies that the server is ok", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });
});