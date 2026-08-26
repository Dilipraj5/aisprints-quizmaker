import {
  UserConflictError,
  type UserService,
} from "@/lib/user-service";
import { jsonError, toPublicUser } from "./public-user";
import { registerBodySchema } from "./schemas";

export async function handleRegister(
  users: UserService,
  rawBody: unknown,
): Promise<Response> {
  const parsed = registerBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError(400, "Validation failed");
  }

  try {
    const created = await users.createUser(parsed.data);
    return Response.json(toPublicUser(created), { status: 201 });
  } catch (error) {
    if (error instanceof UserConflictError) {
      return jsonError(409, error.message, { field: error.field });
    }
    console.error("register failed", error);
    return jsonError(500, "Internal server error");
  }
}
