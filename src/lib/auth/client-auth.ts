import { hashPassword } from "@/lib/password";

const USER_STORAGE_KEY = "quizmaker.currentUser";

/** Fallback when `localStorage` is unavailable (e.g. Vitest node environment). */
let memoryUser: string | null = null;

export type PublicUser = {
  id: string;
  firstName: string;
  lastName: string;
  username: string;
  email: string;
};

export type AuthSuccess = {
  ok: true;
  redirectTo: "/mcq";
  user: PublicUser;
};

export type AuthFailure = {
  ok: false;
  error: string;
  field?: string;
};

export type AuthResult = AuthSuccess | AuthFailure;

export type LogoutResult = {
  ok: true;
  redirectTo: "/login";
};

export type RegisterInput = {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  password: string;
};

export type LoginInput = {
  usernameOrEmail: string;
  password: string;
};

export type McqStubContent = {
  title: string;
  description: string;
  supportsCreate: boolean;
  supportsManage: boolean;
};

function storage(): Storage | null {
  if (typeof window === "undefined") return null;
  return window.localStorage;
}

export function setCurrentUser(user: PublicUser): void {
  const raw = JSON.stringify(user);
  const s = storage();
  if (s) {
    s.setItem(USER_STORAGE_KEY, raw);
  } else {
    memoryUser = raw;
  }
}

export function getCurrentUser(): PublicUser | null {
  const s = storage();
  const raw = s ? s.getItem(USER_STORAGE_KEY) : memoryUser;
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PublicUser;
  } catch {
    return null;
  }
}

export function clearCurrentUser(): void {
  storage()?.removeItem(USER_STORAGE_KEY);
  memoryUser = null;
}

async function readErrorMessage(response: Response): Promise<{
  error: string;
  field?: string;
}> {
  try {
    const body = (await response.json()) as {
      error?: string;
      field?: string;
    };
    return {
      error: body.error ?? "Request failed",
      field: body.field,
    };
  } catch {
    return { error: "Request failed" };
  }
}

export async function submitRegister(
  input: RegisterInput,
): Promise<AuthResult> {
  const passwordHash = await hashPassword(input.password);
  const response = await fetch("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      firstName: input.firstName,
      lastName: input.lastName,
      username: input.username,
      email: input.email,
      passwordHash,
    }),
  });

  if (!response.ok) {
    const { error, field } = await readErrorMessage(response);
    return { ok: false, error, field };
  }

  const user = (await response.json()) as PublicUser;
  setCurrentUser(user);
  return { ok: true, redirectTo: "/mcq", user };
}

export async function submitLogin(input: LoginInput): Promise<AuthResult> {
  const passwordHash = await hashPassword(input.password);
  const response = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      usernameOrEmail: input.usernameOrEmail,
      passwordHash,
    }),
  });

  if (!response.ok) {
    const { error, field } = await readErrorMessage(response);
    return { ok: false, error, field };
  }

  const user = (await response.json()) as PublicUser;
  setCurrentUser(user);
  return { ok: true, redirectTo: "/mcq", user };
}

export async function submitLogout(): Promise<LogoutResult> {
  await fetch("/api/auth/logout", { method: "POST" });
  clearCurrentUser();
  return { ok: true, redirectTo: "/login" };
}

export function getMcqStubContent(): McqStubContent {
  return {
    title: "MCQ coming soon",
    description:
      "Multiple-choice question creation and management will arrive in a later sprint. This is a placeholder page after successful registration or login.",
    supportsCreate: false,
    supportsManage: false,
  };
}
