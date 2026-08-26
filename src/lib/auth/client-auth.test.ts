import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearCurrentUser,
  getCurrentUser,
  getMcqStubContent,
  setCurrentUser,
  submitLogin,
  submitLogout,
  submitRegister,
  type PublicUser,
} from "./client-auth";

const user: PublicUser = {
  id: "user-1",
  firstName: "Ada",
  lastName: "Lovelace",
  username: "ada",
  email: "ada@example.com",
};

describe("submitRegister", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    clearCurrentUser();
  });

  it("builds a POST body with passwordHash and without plain-text password", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(user), { status: 201 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await submitRegister({
      firstName: "Ada",
      lastName: "Lovelace",
      username: "ada",
      email: "ada@example.com",
      password: "secret-password",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;

    expect(init.method).toBe("POST");
    expect(body.passwordHash).toEqual(expect.any(String));
    expect(body.passwordHash).not.toBe("secret-password");
    expect(body).not.toHaveProperty("password");
  });

  it("navigates to /mcq on success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(user), { status: 201 }),
      ),
    );

    const result = await submitRegister({
      firstName: "Ada",
      lastName: "Lovelace",
      username: "ada",
      email: "ada@example.com",
      password: "secret-password",
    });

    expect(result).toEqual({ ok: true, redirectTo: "/mcq", user });
    expect(getCurrentUser()).toEqual(user);
  });

  it("surfaces API validation (400) and conflict (409) errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ error: "Validation failed" }), {
            status: 400,
          }),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({ error: "A user with that email already exists", field: "email" }),
            { status: 409 },
          ),
        ),
    );

    const invalid = await submitRegister({
      firstName: "Ada",
      lastName: "Lovelace",
      username: "ada",
      email: "ada@example.com",
      password: "secret-password",
    });
    const conflict = await submitRegister({
      firstName: "Ada",
      lastName: "Lovelace",
      username: "ada",
      email: "ada@example.com",
      password: "secret-password",
    });

    expect(invalid).toEqual({
      ok: false,
      error: "Validation failed",
    });
    expect(conflict).toEqual({
      ok: false,
      error: "A user with that email already exists",
      field: "email",
    });
  });
});

describe("submitLogin", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    clearCurrentUser();
  });

  it("builds a POST body with passwordHash and without plain-text password", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(user), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await submitLogin({
      usernameOrEmail: "ada",
      password: "secret-password",
    });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;

    expect(init.method).toBe("POST");
    expect(body.passwordHash).toEqual(expect.any(String));
    expect(body.passwordHash).not.toBe("secret-password");
    expect(body).not.toHaveProperty("password");
  });

  it("navigates to /mcq on success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(user), { status: 200 }),
      ),
    );

    const result = await submitLogin({
      usernameOrEmail: "ada@example.com",
      password: "secret-password",
    });

    expect(result).toEqual({ ok: true, redirectTo: "/mcq", user });
    expect(getCurrentUser()).toEqual(user);
  });

  it("surfaces unauthorized (401) errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: "Invalid credentials" }), {
          status: 401,
        }),
      ),
    );

    const result = await submitLogin({
      usernameOrEmail: "ada",
      password: "wrong",
    });

    expect(result).toEqual({ ok: false, error: "Invalid credentials" });
  });
});

describe("submitLogout", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    setCurrentUser(user);
  });

  it("calls POST /api/auth/logout, clears client user state, and navigates to /login", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await submitLogout();

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/logout",
      expect.objectContaining({ method: "POST" }),
    );
    expect(getCurrentUser()).toBeNull();
    expect(result).toEqual({ ok: true, redirectTo: "/login" });
  });
});

describe("getCurrentUser", () => {
  beforeEach(() => {
    clearCurrentUser();
  });

  it("returns a stable object reference for useSyncExternalStore", () => {
    setCurrentUser(user);
    expect(getCurrentUser()).toBe(getCurrentUser());
  });
});

describe("getMcqStubContent", () => {
  it("returns placeholder content only (no MCQ create/manage controls)", () => {
    const content = getMcqStubContent();

    expect(content.title).toMatch(/coming soon|placeholder|stub/i);
    expect(content.supportsCreate).toBe(false);
    expect(content.supportsManage).toBe(false);
  });
});
