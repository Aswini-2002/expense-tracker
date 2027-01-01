"use client";

import { useRef, useState, useTransition } from "react";
import { addIncome } from "@/app/actions";
import { Icon } from "./Icons";

const SOURCES = ["Friend paid back", "Refund", "Gift", "Freelance", "Bonus", "Other"];

export default function AddIncome({ today, symbol }: { today: string; symbol: string }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const [pending, start] = useTransition();
  const [source, setSource] = useState("");
  const [key, setKey] = useState(0);
  const [error, setError] = useState("");

  function open() {
    setSource("");
    setError("");
    setKey((k) => k + 1);
    dlg.current?.showModal();
  }

  return (
    <>
      <button onClick={open} className="btn-ghost"><Icon name="plus" size={16} /> Add money received</button>
      <dialog ref={dlg} className="sheet" onClick={(e) => e.target === dlg.current && dlg.current?.close()}>
        <form
          key={key}
          className="space-y-4 p-5 pb-6"
          action={(fd) =>
            start(async () => {
              setError("");
              try {
                await addIncome(fd);
                dlg.current?.close();
              } catch {
                setError("Couldn't save. Check the amount and who it was from.");
              }
            })
          }
        >
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold tracking-tight">Money received</h3>
            <button type="button" onClick={() => dlg.current?.close()} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full text-ink-2 hover:bg-surface-2">
              <Icon name="x" size={18} />
            </button>
          </div>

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
              placeholder="0"
              aria-label="Amount received"
              className="no-spin w-full min-w-0 bg-transparent text-4xl font-semibold tracking-tight outline-none placeholder:text-ink-2/40"
            />
          </label>

          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-2">From</p>
            <div className="mb-2 flex flex-wrap gap-2">
              {SOURCES.map((s) => (
                <button
                  type="button"
                  key={s}
                  onClick={() => setSource(s)}
                  className={`rounded-full border px-3 py-1.5 text-sm transition ${source === s ? "border-brand bg-brand-soft text-brand" : "border-line text-ink-2 hover:bg-surface-2"}`}
                >
                  {s}
                </button>
              ))}
            </div>
            <input
              name="source"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              required
              maxLength={60}
              placeholder="Who or what? e.g. Rahul, Amazon refund"
              aria-label="From"
              className="input"
            />
          </div>

          <div className="flex gap-2">
            <input name="date" type="date" required defaultValue={today} max={today} aria-label="Date received" className="input !w-auto" />
            <input name="note" maxLength={200} placeholder="Note (optional)" aria-label="Note" className="input" />
          </div>

          <p className="text-xs text-ink-2">This is added to your “Left to spend” for the month. It is not counted as an expense.</p>
          {error && <p className="text-sm text-danger">{error}</p>}
          <button className="btn w-full !py-3.5 text-base" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
        </form>
      </dialog>
    </>
  );
}
