import type { UserService } from "@/lib/user-service";
import { jsonError, toPublicUser } from "./public-user";
import { loginBodySchema } from "./schemas";

export async function handleLogin(
  users: UserService,
  rawBody: unknown,
): Promise<Response> {
  const parsed = loginBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError(400, "Validation failed");
  }

  try {
    const user = await users.findByUsernameOrEmail(
      parsed.data.usernameOrEmail,
    );

    if (!user || user.passwordHash !== parsed.data.passwordHash) {
      return jsonError(401, "Invalid credentials");
    }

    return Response.json(toPublicUser(user), { status: 200 });
  } catch (error) {
    console.error("login failed", error);
    return jsonError(500, "Internal server error");
  }
}
