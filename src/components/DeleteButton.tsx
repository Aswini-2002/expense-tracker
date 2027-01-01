"use client";

import { useTransition } from "react";
import { Icon } from "./Icons";

export default function DeleteButton({
  action,
  label = "Delete",
  confirmText = "Delete this entry?",
}: {
  action: () => Promise<void>;
  label?: string;
  confirmText?: string;
}) {
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      aria-label={label}
      title={label}
      onClick={() => confirm(confirmText) && start(() => action())}
      className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-ink-2 transition hover:bg-danger/10 hover:text-danger disabled:opacity-40"
    >
      <Icon name="trash" size={17} />
    </button>
  );
}
