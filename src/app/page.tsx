import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col justify-center gap-6 p-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">QuizMaker</h1>
        <p className="text-muted-foreground">
          Teacher accounts for a shared multiple-choice test bank. Sign in or
          create an account to continue.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button nativeButton={false} render={<Link href="/login" />}>
          Log in
        </Button>
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href="/register" />}
        >
          Register
        </Button>
      </div>
    </main>
  );
}
