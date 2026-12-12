import Link from "next/link";
import type { CurrentActor } from "@/server/auth/current-actor";
import { signOut } from "../login/actions";

const signOutClass =
  "rounded-sm underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-neutral-900";

export function AppHeader({ actor }: { actor: CurrentActor }) {
  return (
    <header className="border-b border-neutral-200">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-3">
        <Link
          href="/"
          className="rounded-sm text-sm font-semibold tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-neutral-900"
        >
          LotGate
        </Link>
        <form action={signOut} className="flex items-center gap-3 text-sm">
          <span className="text-neutral-600">
            {actor.displayName}
            <span className="ml-2 rounded-sm border border-neutral-300 px-1.5 py-0.5 font-mono text-xs uppercase">
              {actor.role}
            </span>
          </span>
          <button type="submit" className={signOutClass}>
            Sign out
          </button>
        </form>
      </div>
    </header>
  );
}

// Shown when the session is valid but the account has no staff profile.
export function NoAccess() {
  return (
    <main className="mx-auto w-full max-w-sm px-6 py-16 text-sm">
      <h1 className="text-lg font-medium">No access</h1>
      <p className="mt-1 text-neutral-600">
        This account is not set up as LotGate staff. Ask an administrator to
        add it, or sign in with a different account.
      </p>
      <form action={signOut} className="mt-4">
        <button type="submit" className={signOutClass}>
          Sign out
        </button>
      </form>
    </main>
  );
}
