"use client";

import { useRef, useState, useTransition } from "react";
import { addCardPayment } from "@/app/actions";
import { Icon } from "./Icons";

export default function PaymentButton({
  cardId,
  cardName,
  suggestions,
  today,
  symbol,
}: {
  cardId: number;
  cardName: string;
  suggestions: { label: string; amount: number }[];
  today: string;
  symbol: string;
}) {
  const dlg = useRef<HTMLDialogElement>(null);
  const [pending, start] = useTransition();
  const [amount, setAmount] = useState("");
  const [key, setKey] = useState(0);
  const [error, setError] = useState("");

  function open() {
    setAmount("");
    setError("");
    setKey((k) => k + 1);
    dlg.current?.showModal();
  }

  return (
    <>
      <button onClick={open} className="btn-ghost"><Icon name="check" size={16} /> Record payment</button>
      <dialog ref={dlg} className="sheet" onClick={(e) => e.target === dlg.current && dlg.current?.close()}>
        <form
          key={key}
          className="space-y-4 p-5 pb-6"
          action={(fd) =>
            start(async () => {
              setError("");
              try {
                await addCardPayment(fd);
                dlg.current?.close();
              } catch {
                setError("Couldn't save. Check the amount and try again.");
              }
            })
          }
        >
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold tracking-tight">Pay {cardName}</h3>
            <button type="button" onClick={() => dlg.current?.close()} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full text-ink-2 hover:bg-surface-2">
              <Icon name="x" size={18} />
            </button>
          </div>
          <input type="hidden" name="cardId" value={cardId} />

          <label className="flex items-baseline gap-2 rounded-2xl bg-surface-2 px-4 py-4">
            <span className="text-2xl font-medium text-ink-2">{symbol}</span>
            <input
              name="amount"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              required
              autoFocus
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
              aria-label="Payment amount"
              className="no-spin w-full min-w-0 bg-transparent text-4xl font-semibold tracking-tight outline-none placeholder:text-ink-2/40"
            />
          </label>

          {suggestions.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <button
                  type="button"
                  key={s.label}
                  onClick={() => setAmount(String(s.amount))}
                  className="rounded-full border border-line px-3.5 py-1.5 text-sm font-medium text-ink-2 hover:bg-surface-2"
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}

          <div className="flex gap-2">
            <input name="date" type="date" required defaultValue={today} max={today} aria-label="Date paid" className="input !w-auto" />
            <input name="note" maxLength={200} placeholder="Note (optional)" aria-label="Note" className="input" />
          </div>

          {error && <p className="text-sm text-danger">{error}</p>}
          <button className="btn w-full !py-3.5 text-base" disabled={pending}>{pending ? "Saving…" : "Save payment"}</button>
        </form>
      </dialog>
    </>
  );
}
