"use client";

import { useActionState, type ReactNode } from "react";
import type { ActionState } from "../actions";
import { Button } from "./primitives";

const initialState: ActionState = { message: "" };

type ActionFormProps = {
  action: (previous: ActionState, formData: FormData) => Promise<ActionState>;
  submitLabel: string;
  pendingLabel: string;
  children?: ReactNode;
};

// A form bound to a server action: shows progress while it runs and the
// refusal message if the server declines the action.
export function ActionForm({
  action,
  submitLabel,
  pendingLabel,
  children,
}: ActionFormProps) {
  const [state, formAction, pending] = useActionState(action, initialState);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={pending}>
          {pending ? pendingLabel : submitLabel}
        </Button>
        <p role="alert" className="type-compact text-status-error-foreground">
          {state.message}
        </p>
      </div>
    </form>
  );
}
