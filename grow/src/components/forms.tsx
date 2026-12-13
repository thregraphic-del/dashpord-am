"use client";
import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";

export type FormState = { error?: string; success?: string; fieldErrors?: Record<string, string> } | null;
type Action = (prev: FormState, formData: FormData) => Promise<FormState>;

export function SubmitButton({ children, className = "btn-primary", pendingText, confirm, name, value }: {
  children: React.ReactNode; className?: string; pendingText?: string; confirm?: string; name?: string; value?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      name={name}
      value={value}
      className={className}
      disabled={pending}
      onClick={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}
    >
      {pending && <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />}
      {pending && pendingText ? pendingText : children}
    </button>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (!state?.error && !state?.success) return null;
  return (
    <p role={state.error ? "alert" : "status"}
       className={`rounded-xl px-3.5 py-2.5 text-sm font-medium ${state.error ? "bg-rose-50 text-rose-700" : "bg-brand-50 text-brand-800"}`}>
      {state.error ?? state.success}
    </p>
  );
}

/** Server-action form with inline result message. */
export function ActionForm({ action, children, className = "space-y-4", resetOnSuccess = false }: {
  action: Action; children: React.ReactNode; className?: string; resetOnSuccess?: boolean;
}) {
  const [state, formAction] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (resetOnSuccess && state?.success) ref.current?.reset(); }, [state, resetOnSuccess]);
  return (
    <form ref={ref} action={formAction} className={className} noValidate>
      {children}
      <FormMessage state={state} />
    </form>
  );
}
