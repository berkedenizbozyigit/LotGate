"use client";

import { useActionState, type ReactNode } from "react";
import type { ActionState } from "../actions";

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
    <form action={formAction} className="flex flex-col gap-3">
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="h-9 rounded-sm bg-neutral-900 px-3 text-sm font-medium text-white outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2 disabled:opacity-60"
        >
          {pending ? pendingLabel : submitLabel}
        </button>
        <p role="alert" className="text-sm text-red-700">
          {state.message}
        </p>
      </div>
    </form>
  );
}
