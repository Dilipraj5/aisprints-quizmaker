"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import {
  getCurrentUser,
  getMcqStubContent,
  submitLogout,
  subscribeCurrentUser,
} from "@/lib/auth/client-auth";

export default function McqStubPage() {
  const router = useRouter();
  const stub = getMcqStubContent();
  const user = useSyncExternalStore(
    subscribeCurrentUser,
    getCurrentUser,
    () => null,
  );
  const [pending, setPending] = useState(false);

  async function onLogout() {
    setPending(true);
    const result = await submitLogout();
    setPending(false);
    router.push(result.redirectTo);
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col gap-8 p-6">
      <header className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">QuizMaker</p>
          <h1 className="text-2xl font-semibold tracking-tight">{stub.title}</h1>
          {user ? (
            <p className="text-sm text-muted-foreground">
              Signed in as {user.firstName} {user.lastName} ({user.username})
            </p>
          ) : null}
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={onLogout}
          disabled={pending}
        >
          {pending ? "Logging out…" : "Log out"}
        </Button>
      </header>

      <p className="text-muted-foreground">{stub.description}</p>
    </main>
  );
}
