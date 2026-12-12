"use client";

import { useActionState } from "react";
import { signIn, type SignInState } from "./actions";

const initialState: SignInState = { message: "" };

const fieldClass =
  "h-9 w-full rounded-sm border border-foreground/20 bg-background px-2.5 text-sm outline-none focus-visible:border-foreground focus-visible:ring-1 focus-visible:ring-foreground";

export function LoginForm() {
  const [state, formAction, pending] = useActionState(signIn, initialState);

  return (
    <form action={formAction} className="mt-6 flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="text-foreground/70">Email address</span>
        <input
          className={fieldClass}
          type="email"
          name="email"
          autoComplete="username"
          required
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="text-foreground/70">Password</span>
        <input
          className={fieldClass}
          type="password"
          name="password"
          autoComplete="current-password"
          required
        />
      </label>
      <p aria-live="polite" className="min-h-5 text-sm text-red-700">
        {state.message}
      </p>
      <button
        type="submit"
        disabled={pending}
        className="h-9 rounded-sm bg-foreground px-3 text-sm font-medium text-background outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 disabled:opacity-60"
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
