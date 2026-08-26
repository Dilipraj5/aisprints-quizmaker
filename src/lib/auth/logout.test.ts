import { describe, expect, it } from "vitest";
import { handleLogout } from "./logout";

describe("handleLogout", () => {
  it("returns 200 with { ok: true }", async () => {
    const response = await handleLogout();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ ok: true });
  });
});
