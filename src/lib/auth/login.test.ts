import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  UserService,
  createInMemoryUserRepository,
} from "@/lib/user-service";
import { handleLogin } from "./login";

const passwordHash = "hashed-password-abc123";
const otherHash = "hashed-password-other";

describe("handleLogin", () => {
  let users: UserService;
  let findByUsernameOrEmail: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    users = new UserService(createInMemoryUserRepository());
    await users.createUser({
      firstName: "Ada",
      lastName: "Lovelace",
      username: "ada",
      email: "ada@example.com",
      passwordHash,
    });
    findByUsernameOrEmail = vi.spyOn(users, "findByUsernameOrEmail");
  });

  it("looks up via UserService, compares hash, and returns 200 user summary (no hash)", async () => {
    const response = await handleLogin(users, {
      usernameOrEmail: "ada",
      passwordHash,
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(findByUsernameOrEmail).toHaveBeenCalledWith("ada");
    expect(body).toEqual({
      id: expect.any(String),
      firstName: "Ada",
      lastName: "Lovelace",
      username: "ada",
      email: "ada@example.com",
    });
    expect(body).not.toHaveProperty("password");
    expect(body).not.toHaveProperty("passwordHash");
    expect(body).not.toHaveProperty("password_hash");
  });

  it("returns 401 for unknown user or mismatched hash", async () => {
    const unknown = await handleLogin(users, {
      usernameOrEmail: "missing",
      passwordHash,
    });
    const mismatch = await handleLogin(users, {
      usernameOrEmail: "ada@example.com",
      passwordHash: otherHash,
    });

    expect(unknown.status).toBe(401);
    expect(mismatch.status).toBe(401);
    expect(await unknown.json()).toMatchObject({ error: expect.any(String) });
    expect(await mismatch.json()).not.toHaveProperty("passwordHash");
  });

  it("returns 400 for missing or invalid body fields", async () => {
    const response = await handleLogin(users, {
      usernameOrEmail: "",
      passwordHash: "",
    });
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(findByUsernameOrEmail).not.toHaveBeenCalled();
    expect(body).toMatchObject({ error: expect.any(String) });
  });

  it("does not access the database except through UserService", async () => {
    const repository = createInMemoryUserRepository();
    await new UserService(repository).createUser({
      firstName: "Ada",
      lastName: "Lovelace",
      username: "ada",
      email: "ada@example.com",
      passwordHash,
    });
    const find = vi.spyOn(repository, "findByUsernameOrEmail");
    users = new UserService(repository);
    findByUsernameOrEmail = vi.spyOn(users, "findByUsernameOrEmail");

    await handleLogin(users, {
      usernameOrEmail: "ada@example.com",
      passwordHash,
    });

    expect(findByUsernameOrEmail).toHaveBeenCalled();
    expect(find).toHaveBeenCalled();
  });
});
