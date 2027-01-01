"use client";

import { useRef, useState, useTransition } from "react";
import { addExpense } from "@/app/actions";
import { Icon } from "./Icons";

type Cat = { id: number; name: string; emoji: string; color: string };
type Card = { id: number; name: string; emoji: string; color: string };

export default function AddExpense({
  categories,
  day,
  today,
  yesterday,
  symbol,
  cards = [],
  defaultCardId = null,
  label = "Add expense",
}: {
  categories: Cat[];
  day: string;
  today: string;
  yesterday: string;
  symbol: string;
  cards?: Card[];
  defaultCardId?: number | null;
  label?: string;
}) {
  const dlg = useRef<HTMLDialogElement>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [cat, setCat] = useState<number | "">(categories[0]?.id ?? "");
  const [date, setDate] = useState(day);
  const [card, setCard] = useState<number | null>(defaultCardId);
  const [formKey, setFormKey] = useState(0);
  const [toast, setToast] = useState("");

  function open() {
    setDate(day);
    setCard(defaultCardId);
    setError("");
    dlg.current?.showModal();
  }

  return (
    <>
      {/* Desktop trigger */}
      <button onClick={open} className="btn hidden md:inline-flex">
        <Icon name="plus" size={18} /> {label}
      </button>
      {/* Mobile floating trigger */}
      <button
        onClick={open}
        aria-label={label}
        className="fixed bottom-20 right-4 z-30 grid h-14 w-14 place-items-center rounded-2xl bg-brand text-brand-ink shadow-[0_12px_30px_-8px_rgb(15_107_87/0.7)] transition active:scale-95 md:hidden"
      >
        <Icon name="plus" size={26} strokeWidth={2.2} />
      </button>

      <dialog
        ref={dlg}
        className="sheet"
        onClick={(e) => e.target === dlg.current && dlg.current?.close()}
        aria-labelledby="add-title"
      >
        <form
          key={formKey}
          className="space-y-5 p-5 pb-6"
          action={(fd) =>
            start(async () => {
              setError("");
              try {
                await addExpense(fd);
                dlg.current?.close();
                setFormKey((k) => k + 1);
                setCat(categories[0]?.id ?? "");
                setToast("Expense added");
                setTimeout(() => setToast(""), 2200);
              } catch {
                setError("Couldn't save. Check the amount and try again.");
              }
            })
          }
        >
          <div className="flex items-center justify-between">
            <h2 id="add-title" className="text-lg font-semibold tracking-tight">New expense</h2>
            <button
              type="button"
              onClick={() => dlg.current?.close()}
              aria-label="Close"
              className="grid h-9 w-9 place-items-center rounded-full text-ink-2 hover:bg-surface-2"
            >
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
              aria-label="Amount"
              className="no-spin w-full min-w-0 bg-transparent text-4xl font-semibold tracking-tight outline-none placeholder:text-ink-2/40"
            />
          </label>

          <input type="hidden" name="categoryId" value={cat} />
          <fieldset>
            <legend className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-2">Category</legend>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="radiogroup">
              {categories.map((c) => {
                const on = c.id === cat;
                return (
                  <button
                    type="button"
                    key={c.id}
                    role="radio"
                    aria-checked={on}
                    onClick={() => setCat(c.id)}
                    className="flex flex-col items-center gap-1 rounded-2xl border px-1.5 py-2.5 text-center text-[11px] font-medium leading-tight transition active:scale-95"
                    style={{
                      borderColor: on ? c.color : "var(--line)",
                      background: on ? `color-mix(in oklab, ${c.color} 14%, var(--surface))` : "var(--surface)",
                      boxShadow: on ? `0 0 0 1px ${c.color}` : "none",
                    }}
                  >
                    <span className="text-2xl leading-none">{c.emoji}</span>
                    <span className="line-clamp-1">{c.name}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {cards.length > 0 && (
            <fieldset>
              <legend className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-2">Paid with</legend>
              <input type="hidden" name="cardId" value={card ?? ""} />
              <div className="flex flex-wrap gap-2" role="radiogroup">
                {[{ id: null, name: "Cash / UPI", emoji: "💵", color: "#8a8f98" } as const, ...cards].map((c) => {
                  const on = c.id === card;
                  return (
                    <button
                      type="button"
                      key={c.id ?? "cash"}
                      role="radio"
                      aria-checked={on}
                      onClick={() => setCard(c.id)}
                      className="rounded-full border px-3.5 py-1.5 text-sm font-medium transition"
                      style={{
                        borderColor: on ? c.color : "var(--line)",
                        background: on ? `color-mix(in oklab, ${c.color} 14%, var(--surface))` : "transparent",
                        boxShadow: on ? `0 0 0 1px ${c.color}` : "none",
                      }}
                    >
                      {c.emoji} {c.name}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}

          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-2">Date</p>
            <div className="flex flex-wrap items-center gap-2">
              {[
                ["Today", today],
                ["Yesterday", yesterday],
              ].map(([label, v]) => (
                <button
                  type="button"
                  key={label}
                  onClick={() => setDate(v)}
                  className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                    date === v ? "border-brand bg-brand-soft text-brand" : "border-line text-ink-2 hover:bg-surface-2"
                  }`}
                >
                  {label}
                </button>
              ))}
              <input
                name="date"
                type="date"
                required
                value={date}
                max={today}
                onChange={(e) => setDate(e.target.value)}
                aria-label="Date"
                className="input !w-auto !rounded-full !py-1.5 text-sm"
              />
            </div>
          </div>

          <input name="note" maxLength={200} placeholder="Add a note (optional)" aria-label="Note" className="input" />

          {error && <p className="text-sm text-danger">{error}</p>}
          <button className="btn w-full !py-3.5 text-base" disabled={pending}>
            {pending ? "Saving…" : "Save expense"}
          </button>
        </form>
      </dialog>

      {toast && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-50 flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-medium text-bg shadow-xl md:bottom-8"
          style={{ transform: "translateX(-50%)", animation: "toast-in .25s ease-out" }}
        >
          <Icon name="check" size={16} /> {toast}
        </div>
      )}
    </>
  );
}
