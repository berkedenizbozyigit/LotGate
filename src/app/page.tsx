import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getCurrentActor } from "@/server/auth/current-actor";
import { signOut } from "./login/actions";

async function Workspace() {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");

  return (
    <>
      <div className="flex items-baseline justify-between border-b border-foreground/15 pb-3">
        <h1 className="text-lg font-medium">LotGate</h1>
        <form action={signOut} className="flex items-baseline gap-3 text-sm">
          <span className="text-foreground/70">
            {actor.displayName} · {actor.role}
          </span>
          <button
            type="submit"
            className="rounded-sm underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-foreground"
          >
            Sign out
          </button>
        </form>
      </div>
      <p className="mt-6 text-sm text-foreground/70">
        The verification workspace is not built yet.
      </p>
    </>
  );
}

export default function HomePage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-16">
      {/* The session is read per request, so this part renders at request time. */}
      <Suspense fallback={<p className="text-sm text-foreground/70">Loading…</p>}>
        <Workspace />
      </Suspense>
    </main>
  );
}
