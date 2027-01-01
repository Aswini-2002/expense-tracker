"use client";

import { useRef, useState, useTransition } from "react";
import { deleteCard, saveCard } from "@/app/actions";
import { Icon } from "./Icons";

export type EditableCard = {
  id: number;
  name: string;
  emoji: string;
  color: string;
  creditLimit: number | null;
  statementDay: number | null;
  dueDay: number | null;
  openingBalance: number;
  openingDueOn: string | null;
};

function ordinal(n: number) {
  if (n % 100 >= 11 && n % 100 <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

/** Plain-English summary of the two days, so the user can check them. */
function preview(st: number | null, due: number | null) {
  if (!st) return "Leave the statement day blank to bill by calendar month.";
  const cycle = `Cycle: ${ordinal(st + 1)} to ${ordinal(st)}`;
  if (!due) return `${cycle}. Add a due day to see when bills are payable.`;
  return `${cycle}. Bill due on the ${ordinal(due)} ${due > st ? "of the same month" : "of the next month"}.`;
}

const SWATCHES = ["#257de0", "#6a4ce2", "#f47230", "#00b894", "#ee7fac", "#ec4647", "#f2a600", "#8a8f98"];

/** Add a card (no `card` prop) or edit/delete one. */
export default function CardEditor({ card, symbol }: { card?: EditableCard; symbol: string }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [key, setKey] = useState(0);
  const [color, setColor] = useState(card?.color ?? SWATCHES[0]);
  const [st, setSt] = useState(card?.statementDay ? String(card.statementDay) : "");
  const [due, setDue] = useState(card?.dueDay ? String(card.dueDay) : "");

  function open() {
    setError("");
    setColor(card?.color ?? SWATCHES[0]);
    setSt(card?.statementDay ? String(card.statementDay) : "");
    setDue(card?.dueDay ? String(card.dueDay) : "");
    setKey((k) => k + 1);
    dlg.current?.showModal();
  }

  return (
    <>
      {card ? (
        <button onClick={open} className="btn-ghost"><Icon name="pencil" size={15} /> Edit card</button>
      ) : (
        <button onClick={open} className="btn"><Icon name="plus" size={18} /> Add card</button>
      )}

      <dialog ref={dlg} className="sheet" onClick={(e) => e.target === dlg.current && dlg.current?.close()}>
        <form
          key={key}
          className="space-y-4 p-5 pb-6"
          action={(fd) =>
            start(async () => {
              setError("");
              try {
                await saveCard(fd);
                dlg.current?.close();
              } catch {
                setError("Couldn't save. Check the details and try again.");
              }
            })
          }
        >
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold tracking-tight">{card ? "Edit card" : "Add credit card"}</h3>
            <button type="button" onClick={() => dlg.current?.close()} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full text-ink-2 hover:bg-surface-2">
              <Icon name="x" size={18} />
            </button>
          </div>
          {card && <input type="hidden" name="id" value={card.id} />}
          <input type="hidden" name="color" value={color} />

          <div className="flex gap-2">
            <input name="emoji" defaultValue={card?.emoji ?? "💳"} maxLength={4} aria-label="Emoji" className="input !w-16 text-center text-lg" />
            <input name="name" defaultValue={card?.name} required maxLength={40} placeholder="Card name, e.g. HDFC Regalia" aria-label="Card name" className="input" autoFocus />
          </div>

          <div className="flex flex-wrap gap-2.5" role="radiogroup" aria-label="Colour">
            {SWATCHES.map((c) => (
              <button
                type="button"
                key={c}
                role="radio"
                aria-checked={color === c}
                aria-label={c}
                onClick={() => setColor(c)}
                className="h-8 w-8 rounded-full ring-offset-2 ring-offset-surface transition"
                style={{ background: c, boxShadow: color === c ? "0 0 0 2px var(--surface), 0 0 0 4px var(--ink)" : "none" }}
              />
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-medium text-ink-2">
              Statement day (1-28)
              <input name="statementDay" type="number" min="1" max="28" inputMode="numeric" value={st} onChange={(e) => setSt(e.target.value)} placeholder="e.g. 20" className="input no-spin mt-1" />
            </label>
            <label className="block text-xs font-medium text-ink-2">
              Payment due day (1-28)
              <input name="dueDay" type="number" min="1" max="28" inputMode="numeric" value={due} onChange={(e) => setDue(e.target.value)} placeholder="e.g. 5" className="input no-spin mt-1" />
            </label>
          </div>
          <p className="rounded-xl bg-brand-soft px-3 py-2 text-xs text-brand">{preview(Number(st) || null, Number(due) || null)}</p>

          <label className="block text-xs font-medium text-ink-2">
            Credit limit (optional)
            <input name="creditLimit" type="number" min="0" step="0.01" inputMode="decimal" defaultValue={card?.creditLimit ?? ""} placeholder={symbol} className="input no-spin mt-1" />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-medium text-ink-2">
              Already owed before tracking
              <input name="openingBalance" type="number" min="0" step="0.01" inputMode="decimal" defaultValue={card?.openingBalance || ""} placeholder={`${symbol} 0`} className="input no-spin mt-1" />
            </label>
            <label className="block text-xs font-medium text-ink-2">
              …which is due on
              <input name="openingDueOn" type="date" defaultValue={card?.openingDueOn ?? ""} className="input mt-1" />
            </label>
          </div>

          {error && <p className="text-sm text-danger">{error}</p>}
          <button className="btn w-full !py-3.5 text-base" disabled={pending}>{pending ? "Saving…" : "Save card"}</button>
          {card && (
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                confirm(`Delete ${card.name}? Its payments are deleted too. Expenses charged to it stay in your records as normal expenses.`) &&
                start(() => deleteCard(card.id))
              }
              className="w-full rounded-xl py-2 text-sm font-medium text-danger hover:bg-danger/10"
            >
              Delete this card
            </button>
          )}
        </form>
      </dialog>
    </>
  );
}
