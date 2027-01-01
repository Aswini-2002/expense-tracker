"use client";

import { useActionState } from "react";
import { login } from "../actions";

export default function LoginForm() {
  const [error, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="card space-y-3 p-5">
      <input
        name="passcode"
        type="password"
        required
        autoFocus
        autoComplete="current-password"
        placeholder="Passcode"
        aria-label="Passcode"
        className="input text-center text-lg tracking-widest"
      />
      {error && <p role="alert" className="text-center text-sm text-danger">{error}</p>}
      <button className="btn w-full !py-3" disabled={pending}>{pending ? "Checking…" : "Unlock"}</button>
    </form>
  );
}
