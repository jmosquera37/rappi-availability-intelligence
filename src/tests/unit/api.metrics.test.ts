import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/metrics/route";

describe("GET /api/metrics", () => {
  it("returns dashboard metrics for a valid date range", async () => {
    const response = await GET(new Request("http://localhost/api/metrics?from=2026-02-01&to=2026-02-01"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.range).toMatchObject({
      fromDate: "2026-02-01",
      toDate: "2026-02-01",
      observationCount: 6412,
    });
    expect(body.kpis).toMatchObject({ count: 6412 });
    expect(body.meta).toMatchObject({
      totalObservations: 67141,
      invalidRows: 0,
      duplicateTimestamps: 0,
      negativeValues: 0,
    });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("rejects malformed and impossible calendar dates", async () => {
    const malformed = await GET(new Request("http://localhost/api/metrics?from=2026-2-01&to=2026-02-01"));
    const impossible = await GET(new Request("http://localhost/api/metrics?from=2026-02-30&to=2026-02-30"));

    expect(malformed.status).toBe(400);
    expect(impossible.status).toBe(400);
    await expect(impossible.json()).resolves.toMatchObject({ error: expect.stringContaining("Formato de fecha inválido") });
  });

  it("rejects ranges outside the dataset", async () => {
    const response = await GET(new Request("http://localhost/api/metrics?from=2026-01-01&to=2026-01-02"));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({ error: expect.stringContaining("fuera del periodo disponible") });
  });
});
