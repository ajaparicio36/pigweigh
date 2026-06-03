import { describe, expect, it } from "vitest";
import { sendError, sendSingleError, sendSuccess } from "@/lib/response";

describe("response helpers", () => {
  it("sendSuccess wraps data in envelope", async () => {
    const res = sendSuccess({ name: "test" });
    const body = await res.json();
    expect(body).toEqual({ data: { name: "test" }, errors: [] });
    expect(res.status).toBe(200);
  });

  it("sendSuccess accepts custom status", () => {
    const res = sendSuccess("ok", 201);
    expect(res.status).toBe(201);
  });

  it("sendError returns errors array", async () => {
    const res = sendError([{ field: "name", message: "Required" }], 422);
    const body = await res.json();
    expect(body).toEqual({
      data: null,
      errors: [{ field: "name", message: "Required" }],
    });
    expect(res.status).toBe(422);
  });

  it("sendSingleError wraps single error", async () => {
    const res = sendSingleError("Not found", 404, "id");
    const body = await res.json();
    expect(body.errors).toEqual([{ field: "id", message: "Not found" }]);
    expect(res.status).toBe(404);
  });
});
