"use client";

import { useActionState } from "react";
import { Button, Input, Label } from "../ui/primitives";
import { signIn, type SignInState } from "./actions";

const initialState: SignInState = { message: "", email: "" };

export function LoginForm() {
  const [state, formAction, pending] = useActionState(signIn, initialState);
  const failed = state.message !== "";

  return (
    <form action={formAction} className="mt-8 flex flex-col gap-5">
      <Label>
        Email address
        <Input
          type="email"
          name="email"
          defaultValue={state.email}
          autoComplete="username"
          aria-invalid={failed || undefined}
          required
        />
      </Label>
      <Label>
        Password
        <Input
          type="password"
          name="password"
          autoComplete="current-password"
          aria-invalid={failed || undefined}
          required
        />
      </Label>
      <p
        role="alert"
        className="min-h-[21px] type-compact text-status-error-foreground"
      >
        {state.message}
      </p>
      <Button type="submit" size="cta" loading={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
