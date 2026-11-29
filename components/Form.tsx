"use client";

import { useState } from "react";
import { ApiError, errorText } from "@/lib/api";

/** Field with its label and the API's error for it, if any. */
export function Field({
  id,
  label,
  error,
  hint,
  ...input
}: { id: string; label: string; error?: string | null; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} name={id} className="input" aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} {...input} />
      {hint && !error && <span className="subtle small">{hint}</span>}
      {error && (
        <span id={`${id}-error`} className="error">
          {error}
        </span>
      )}
    </div>
  );
}

/** Runs a submit, keeping the busy state and the error (with the field it belongs to). */
export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError({ message: errorText(e), field: e instanceof ApiError ? e.field : undefined });
    } finally {
      setBusy(false);
    }
  }
  const fieldError = (f: string) => (error?.field === f ? error.message : null);
  const formError = error && !error.field ? error.message : null;
  return { busy, run, fieldError, formError, setError };
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="banner bad" role="alert">
      {message}
    </div>
  );
}
