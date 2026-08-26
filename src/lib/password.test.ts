import { describe, expect, it } from "vitest";
import { hashPassword } from "./password";

describe("hashPassword", () => {
  it("returns a non-empty hash different from the plain-text input", async () => {
    const plain = "secret-password";
    const hash = await hashPassword(plain);

    expect(hash.length).toBeGreaterThan(0);
    expect(hash).not.toBe(plain);
  });

  it("is deterministic for the same input (register/login comparison contract)", async () => {
    const plain = "same-password-twice";

    const first = await hashPassword(plain);
    const second = await hashPassword(plain);

    expect(first).toBe(second);
  });
});
