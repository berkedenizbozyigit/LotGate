import Link from "next/link";
import type { ReactNode } from "react";
import type { CurrentActor } from "@/server/auth/current-actor";
import { signOut } from "../login/actions";
import { BrandMark, Wordmark } from "./brand";
import { Button } from "./primitives";

export function AppHeader({ actor }: { actor: CurrentActor }) {
  return (
    <header className="bg-canvas">
      <div className="app-container flex h-[70px] items-center gap-3">
        <Link
          href="/"
          aria-label="LotGate, all shipments"
          className="flex items-center gap-2.5 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-4 focus-visible:ring-offset-canvas"
        >
          <BrandMark />
          <Wordmark />
        </Link>
        <span className="ml-2 hidden border-l border-border-strong pl-5 type-compact text-foreground-muted sm:block">
          Certificate review
        </span>
        <form action={signOut} className="ml-auto flex items-center gap-3">
          <span className="hidden type-compact sm:block">{actor.displayName}</span>
          <span className="type-meta text-foreground-muted">{actor.role}</span>
          <Button type="submit" variant="secondary" size="compact">
            Sign out
          </Button>
        </form>
      </div>
    </header>
  );
}

// The signed-in frame shared by every page: header above a padded canvas.
export function AppShell({
  actor,
  children,
}: {
  actor: CurrentActor;
  children: ReactNode;
}) {
  return (
    <>
      <AppHeader actor={actor} />
      <main className="app-container flex flex-1 flex-col gap-5 pb-10">
        {children}
      </main>
    </>
  );
}

// Shown when the session is valid but the account has no staff profile.
export function NoAccess() {
  return (
    <main className="mx-auto w-full max-w-[400px] px-5 py-16">
      <h1 className="type-title">No access</h1>
      <p className="mt-3 text-foreground-muted">
        This account is not set up as LotGate staff. Ask an administrator to
        add it, or sign in with a different account.
      </p>
      <form action={signOut} className="mt-6">
        <Button type="submit" variant="secondary">
          Sign out
        </Button>
      </form>
    </main>
  );
}
