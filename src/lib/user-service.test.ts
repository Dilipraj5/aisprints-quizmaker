import { beforeEach, describe, expect, it } from "vitest";
import {
  UserConflictError,
  UserNotFoundError,
  UserService,
  createInMemoryUserRepository,
  type CreateUserInput,
} from "./user-service";

const passwordHash = "hashed-password-abc123";
const plainPassword = "secret-password";

function baseInput(overrides: Partial<CreateUserInput> = {}): CreateUserInput {
  return {
    firstName: "Ada",
    lastName: "Lovelace",
    username: "ada",
    email: "ada@example.com",
    passwordHash,
    ...overrides,
  };
}

describe("UserService", () => {
  let users: UserService;

  beforeEach(() => {
    users = new UserService(createInMemoryUserRepository());
  });

  it("createUser persists a user with id, first name, last name, username, email, and password hash", async () => {
    const created = await users.createUser(baseInput());

    expect(created.id).toBeTruthy();
    expect(created.firstName).toBe("Ada");
    expect(created.lastName).toBe("Lovelace");
    expect(created.username).toBe("ada");
    expect(created.email).toBe("ada@example.com");
    expect(created.passwordHash).toBe(passwordHash);
  });

  it("createUser allows username and email to be the same value on one user", async () => {
    const same = "ada@example.com";
    const created = await users.createUser(
      baseInput({ username: same, email: same }),
    );

    expect(created.username).toBe(same);
    expect(created.email).toBe(same);
  });

  it("createUser stores only the provided hash in password_hash (not plain text)", async () => {
    const created = await users.createUser(baseInput());

    expect(created.passwordHash).toBe(passwordHash);
    expect(created.passwordHash).not.toBe(plainPassword);
  });

  it("createUser rejects duplicate username", async () => {
    await users.createUser(baseInput());

    await expect(
      users.createUser(
        baseInput({
          email: "other@example.com",
          username: "ada",
        }),
      ),
    ).rejects.toMatchObject({
      name: "UserConflictError",
      field: "username",
    } satisfies Partial<UserConflictError>);
  });

  it("createUser rejects duplicate email", async () => {
    await users.createUser(baseInput());

    await expect(
      users.createUser(
        baseInput({
          username: "other",
          email: "ada@example.com",
        }),
      ),
    ).rejects.toMatchObject({
      name: "UserConflictError",
      field: "email",
    } satisfies Partial<UserConflictError>);
  });

  it("findByUsernameOrEmail returns the user when matched by username", async () => {
    const created = await users.createUser(baseInput());

    const found = await users.findByUsernameOrEmail("ada");

    expect(found).not.toBeNull();
    expect(found?.id).toBe(created.id);
    expect(found?.username).toBe("ada");
  });

  it("findByUsernameOrEmail returns the user when matched by email", async () => {
    const created = await users.createUser(baseInput());

    const found = await users.findByUsernameOrEmail("ada@example.com");

    expect(found).not.toBeNull();
    expect(found?.id).toBe(created.id);
    expect(found?.email).toBe("ada@example.com");
  });

  it("updateUser updates mutable fields and stores a hash only when password is updated", async () => {
    const created = await users.createUser(baseInput());
    const newHash = "hashed-password-updated";

    const updated = await users.updateUser(created.id, {
      firstName: "Augusta",
      lastName: "Byron",
      passwordHash: newHash,
    });

    expect(updated.firstName).toBe("Augusta");
    expect(updated.lastName).toBe("Byron");
    expect(updated.passwordHash).toBe(newHash);
    expect(updated.passwordHash).not.toBe(plainPassword);
  });

  it("deleteUser removes the user so subsequent reads return not found", async () => {
    const created = await users.createUser(baseInput());

    await users.deleteUser(created.id);

    await expect(users.findByUsernameOrEmail("ada")).resolves.toBeNull();
    await expect(users.deleteUser(created.id)).rejects.toBeInstanceOf(
      UserNotFoundError,
    );
  });
});
