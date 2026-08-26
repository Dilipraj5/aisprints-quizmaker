import { getCloudflareContext } from "@opennextjs/cloudflare";
import { handleRegister } from "@/lib/auth/register";
import { createUserService } from "@/lib/user-service";

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const users = createUserService(env.quizmaker_app_database);
  return handleRegister(users, body);
}
