import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  UserConflictError,
  UserService,
  createInMemoryUserRepository,
} from "@/lib/user-service";
import { handleRegister } from "./register";

const passwordHash = "hashed-password-abc123";

function validBody(overrides: Record<string, unknown> = {}) {
  return {
    firstName: "Ada",
    lastName: "Lovelace",
    username: "ada",
    email: "ada@example.com",
    passwordHash,
    ...overrides,
  };
}

describe("handleRegister", () => {
  let users: UserService;
  let createUser: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    users = new UserService(createInMemoryUserRepository());
    createUser = vi.spyOn(users, "createUser");
  });

  it("creates a user through UserService and returns 201 with a summary (no hash)", async () => {
    const response = await handleRegister(users, validBody());
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(createUser).toHaveBeenCalledTimes(1);
    expect(createUser).toHaveBeenCalledWith({
      firstName: "Ada",
      lastName: "Lovelace",
      username: "ada",
      email: "ada@example.com",
      passwordHash,
    });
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

  it("allows username and email to be the same value", async () => {
    const same = "ada@example.com";
    const response = await handleRegister(
      users,
      validBody({ username: same, email: same }),
    );
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.username).toBe(same);
    expect(body.email).toBe(same);
  });

  it("returns 400 when required fields are missing or invalid", async () => {
    const response = await handleRegister(users, {
      firstName: "",
      lastName: "Lovelace",
      username: "ada",
      email: "not-an-email",
      passwordHash: "",
    });
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(createUser).not.toHaveBeenCalled();
    expect(body).toMatchObject({ error: expect.any(String) });
    expect(body).not.toHaveProperty("passwordHash");
  });

  it("returns 409 when username or email already exists", async () => {
    createUser.mockRejectedValueOnce(new UserConflictError("username"));

    const response = await handleRegister(users, validBody());
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body).toMatchObject({
      error: expect.any(String),
      field: "username",
    });
    expect(body).not.toHaveProperty("passwordHash");
  });

  it("does not access the database except through UserService", async () => {
    const repository = createInMemoryUserRepository();
    const create = vi.spyOn(repository, "create");
    users = new UserService(repository);
    createUser = vi.spyOn(users, "createUser");

    await handleRegister(users, validBody());

    expect(createUser).toHaveBeenCalled();
    expect(create).toHaveBeenCalled();
  });
});

describe("handleRegister integration with real UserService conflicts", () => {
  it("returns 409 for a duplicate email via UserService", async () => {
    const users = new UserService(createInMemoryUserRepository());
    await users.createUser({
      firstName: "Ada",
      lastName: "Lovelace",
      username: "ada",
      email: "ada@example.com",
      passwordHash,
    });

    const response = await handleRegister(
      users,
      validBody({ username: "other" }),
    );
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.field).toBe("email");
  });
});
