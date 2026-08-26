export type CreateUserInput = {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  passwordHash: string;
};

export type UpdateUserInput = {
  firstName?: string;
  lastName?: string;
  username?: string;
  email?: string;
  passwordHash?: string;
};

export type UserRecord = {
  id: string;
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
};

export type UserConflictField = "username" | "email";

export class UserConflictError extends Error {
  readonly field: UserConflictField;

  constructor(field: UserConflictField) {
    super(`A user with that ${field} already exists`);
    this.name = "UserConflictError";
    this.field = field;
  }
}

export class UserNotFoundError extends Error {
  constructor(message = "User not found") {
    super(message);
    this.name = "UserNotFoundError";
  }
}

export interface UserRepository {
  create(input: CreateUserInput): Promise<UserRecord>;
  findByUsernameOrEmail(usernameOrEmail: string): Promise<UserRecord | null>;
  update(id: string, input: UpdateUserInput): Promise<UserRecord>;
  delete(id: string): Promise<void>;
}

type UserRow = {
  id: string;
  first_name: string;
  last_name: string;
  username: string;
  email: string;
  password_hash: string;
  created_at: string;
  updated_at: string;
};

function mapRow(row: UserRow): UserRecord {
  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    username: row.username,
    email: row.email,
    passwordHash: row.password_hash,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function nowIso(): string {
  return new Date().toISOString();
}

function newUserId(): string {
  return crypto.randomUUID().replace(/-/g, "");
}

export class UserService {
  constructor(private readonly repository: UserRepository) {}

  createUser(input: CreateUserInput): Promise<UserRecord> {
    return this.repository.create(input);
  }

  findByUsernameOrEmail(
    usernameOrEmail: string,
  ): Promise<UserRecord | null> {
    return this.repository.findByUsernameOrEmail(usernameOrEmail);
  }

  updateUser(id: string, input: UpdateUserInput): Promise<UserRecord> {
    return this.repository.update(id, input);
  }

  deleteUser(id: string): Promise<void> {
    return this.repository.delete(id);
  }
}

export function createInMemoryUserRepository(): UserRepository {
  const users = new Map<string, UserRecord>();

  function assertNoConflict(
    username: string,
    email: string,
    exceptId?: string,
  ): void {
    for (const user of users.values()) {
      if (exceptId && user.id === exceptId) continue;
      if (user.username === username) {
        throw new UserConflictError("username");
      }
      if (user.email === email) {
        throw new UserConflictError("email");
      }
    }
  }

  return {
    async create(input) {
      assertNoConflict(input.username, input.email);
      const timestamp = nowIso();
      const record: UserRecord = {
        id: newUserId(),
        firstName: input.firstName,
        lastName: input.lastName,
        username: input.username,
        email: input.email,
        passwordHash: input.passwordHash,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      users.set(record.id, record);
      return { ...record };
    },

    async findByUsernameOrEmail(usernameOrEmail) {
      for (const user of users.values()) {
        if (
          user.username === usernameOrEmail ||
          user.email === usernameOrEmail
        ) {
          return { ...user };
        }
      }
      return null;
    },

    async update(id, input) {
      const existing = users.get(id);
      if (!existing) {
        throw new UserNotFoundError();
      }

      const next: UserRecord = {
        ...existing,
        firstName: input.firstName ?? existing.firstName,
        lastName: input.lastName ?? existing.lastName,
        username: input.username ?? existing.username,
        email: input.email ?? existing.email,
        passwordHash: input.passwordHash ?? existing.passwordHash,
        updatedAt: nowIso(),
      };

      assertNoConflict(next.username, next.email, id);
      users.set(id, next);
      return { ...next };
    },

    async delete(id) {
      if (!users.has(id)) {
        throw new UserNotFoundError();
      }
      users.delete(id);
    },
  };
}

function isUniqueConstraintError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const message =
    "message" in error && typeof error.message === "string"
      ? error.message
      : String(error);
  return (
    message.includes("UNIQUE constraint failed") ||
    message.includes("D1_ERROR")
  );
}

function conflictFieldFromError(error: unknown): UserConflictField {
  const message =
    error && typeof error === "object" && "message" in error
      ? String(error.message)
      : String(error);
  if (message.includes("users.email") || message.includes(".email")) {
    return "email";
  }
  return "username";
}

export function createD1UserRepository(db: D1Database): UserRepository {
  return {
    async create(input) {
      const id = newUserId();
      const timestamp = nowIso();

      try {
        await db
          .prepare(
            `INSERT INTO users (id, first_name, last_name, username, email, password_hash, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`,
          )
          .bind(
            id,
            input.firstName,
            input.lastName,
            input.username,
            input.email,
            input.passwordHash,
            timestamp,
            timestamp,
          )
          .run();
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          throw new UserConflictError(conflictFieldFromError(error));
        }
        throw error;
      }

      const { results } = await db
        .prepare(`SELECT * FROM users WHERE id = ?1`)
        .bind(id)
        .all<UserRow>();

      const row = results[0];
      if (!row) {
        throw new Error("Failed to read user after create");
      }
      return mapRow(row);
    },

    async findByUsernameOrEmail(usernameOrEmail) {
      const { results } = await db
        .prepare(
          `SELECT * FROM users WHERE username = ?1 OR email = ?1 LIMIT 1`,
        )
        .bind(usernameOrEmail)
        .all<UserRow>();

      const row = results[0];
      return row ? mapRow(row) : null;
    },

    async update(id, input) {
      const { results: existingResults } = await db
        .prepare(`SELECT * FROM users WHERE id = ?1`)
        .bind(id)
        .all<UserRow>();

      const existing = existingResults[0];
      if (!existing) {
        throw new UserNotFoundError();
      }

      const next = {
        firstName: input.firstName ?? existing.first_name,
        lastName: input.lastName ?? existing.last_name,
        username: input.username ?? existing.username,
        email: input.email ?? existing.email,
        passwordHash: input.passwordHash ?? existing.password_hash,
        updatedAt: nowIso(),
      };

      try {
        await db
          .prepare(
            `UPDATE users
             SET first_name = ?1,
                 last_name = ?2,
                 username = ?3,
                 email = ?4,
                 password_hash = ?5,
                 updated_at = ?6
             WHERE id = ?7`,
          )
          .bind(
            next.firstName,
            next.lastName,
            next.username,
            next.email,
            next.passwordHash,
            next.updatedAt,
            id,
          )
          .run();
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          throw new UserConflictError(conflictFieldFromError(error));
        }
        throw error;
      }

      const { results } = await db
        .prepare(`SELECT * FROM users WHERE id = ?1`)
        .bind(id)
        .all<UserRow>();

      const row = results[0];
      if (!row) {
        throw new UserNotFoundError();
      }
      return mapRow(row);
    },

    async delete(id) {
      const result = await db
        .prepare(`DELETE FROM users WHERE id = ?1`)
        .bind(id)
        .run();

      if (!result.meta.changes) {
        throw new UserNotFoundError();
      }
    },
  };
}

export function createUserService(db: D1Database): UserService {
  return new UserService(createD1UserRepository(db));
}
