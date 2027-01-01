"use client";

import { useRef, useState, useTransition } from "react";
import { deletePlanItem, savePlanItem, togglePlanCheck } from "@/app/actions";
import { Icon } from "./Icons";

export type Line = {
  id: number;
  label: string;
  emoji: string;
  amount: number;
  amountLabel: string;
  once: boolean;
  done: boolean;
};

type Kind = "income" | "fixed" | "saving";

const COPY: Record<Kind, { title: string; hint: string; add: string; check?: string; suggestions: [string, string][] }> = {
  income: {
    title: "Income",
    hint: "Your take-home pay. Set it once and it carries forward every month.",
    add: "Add income",
    suggestions: [["💼", "Salary"], ["🧑‍💻", "Freelance"], ["🎁", "Bonus"], ["💸", "Other income"]],
  },
  fixed: {
    title: "Fixed bills",
    hint: "Money that is already spoken for each month.",
    add: "Add bill",
    check: "Paid",
    suggestions: [["🏠", "Rent"], ["🏦", "EMI"], ["🛡️", "Insurance"], ["📶", "Phone & internet"], ["📺", "Subscriptions"], ["⚡", "Electricity"]],
  },
  saving: {
    title: "Savings",
    hint: "Pay yourself first. One line per place your savings go.",
    add: "Add savings",
    check: "Transferred",
    suggestions: [["🛟", "Emergency fund"], ["📈", "SIP / Mutual fund"], ["🪙", "Gold"], ["🏦", "FD / RD"], ["✈️", "Trip fund"], ["🎯", "Goal"]],
  },
};

export default function PlanSection({
  kind,
  month,
  monthName,
  lines,
  totalLabel,
  symbol,
  accent,
  extra = [],
}: {
  kind: Kind;
  month: string;
  monthName: string;
  lines: Line[];
  totalLabel: string;
  symbol: string;
  accent: string;
  extra?: { label: string; emoji: string; sub: string; amountLabel: string; href: string }[];
}) {
  const copy = COPY[kind];
  const dlg = useRef<HTMLDialogElement>(null);
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<Line | null>(null);
  const [vals, setVals] = useState({ emoji: "", label: "" });
  const [formKey, setFormKey] = useState(0);
  const [error, setError] = useState("");

  function openFor(line: Line | null, preset?: [string, string]) {
    setEditing(line);
    setError("");
    setVals(line ? { emoji: line.emoji, label: line.label } : preset ? { emoji: preset[0], label: preset[1] } : { emoji: "", label: "" });
    setFormKey((k) => k + 1);
    dlg.current?.showModal();
  }

  return (
    <section className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-[4px]" style={{ background: accent }} />
            <h2 className="font-semibold">{copy.title}</h2>
          </div>
          <p className="mt-0.5 text-sm text-ink-2">{copy.hint}</p>
        </div>
        <p className="shrink-0 text-lg font-semibold tracking-tight">{totalLabel}</p>
      </div>

      {lines.length > 0 && (
        <ul className="mt-3 divide-y divide-line">
          {lines.map((l) => (
            <li key={l.id} className="flex items-center gap-3 py-3">
              {copy.check ? (
                <button
                  role="checkbox"
                  aria-checked={l.done}
                  aria-label={`${l.label}: ${copy.check}`}
                  title={copy.check}
                  disabled={pending}
                  onClick={() => start(() => togglePlanCheck(l.id, month))}
                  className={`grid h-6 w-6 shrink-0 place-items-center rounded-lg border-2 transition ${
                    l.done ? "border-brand bg-brand text-brand-ink" : "border-line text-transparent hover:border-ink-2"
                  }`}
                >
                  <Icon name="check" size={14} strokeWidth={3} />
                </button>
              ) : (
                <span className="w-6" />
              )}
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg" style={{ background: `color-mix(in oklab, ${accent} 16%, var(--surface))` }}>
                {l.emoji}
              </span>
              <div className="min-w-0 flex-1">
                <p className={`truncate font-medium ${l.done ? "text-ink-2 line-through decoration-ink-2/40" : ""}`}>{l.label}</p>
                {l.once && <p className="text-xs text-ink-2">This month only</p>}
              </div>
              <span className="font-semibold tabular-nums">{l.amountLabel}</span>
              <button onClick={() => openFor(l)} aria-label={`Edit ${l.label}`} className="grid h-9 w-9 place-items-center rounded-xl text-ink-2 hover:bg-surface-2 hover:text-ink">
                <Icon name="pencil" size={16} />
              </button>
              <button
                aria-label={`Remove ${l.label}`}
                disabled={pending}
                onClick={() => confirm(`Remove "${l.label}" from ${monthName} onward? Earlier months keep it.`) && start(() => deletePlanItem(l.id, month))}
                className="grid h-9 w-9 place-items-center rounded-xl text-ink-2 hover:bg-danger/10 hover:text-danger disabled:opacity-40"
              >
                <Icon name="trash" size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {extra.length > 0 && (
        <ul className="mt-1 divide-y divide-line border-t border-line">
          {extra.map((x) => (
            <li key={x.label}>
              <a href={x.href} className="flex items-center gap-3 py-3 hover:opacity-80">
                <span className="w-6" />
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg" style={{ background: `color-mix(in oklab, ${accent} 16%, var(--surface))` }}>{x.emoji}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{x.label}</p>
                  <p className="text-xs text-ink-2">{x.sub}</p>
                </div>
                <span className="font-semibold tabular-nums">{x.amountLabel}</span>
                <Icon name="right" size={16} className="text-ink-2" />
              </a>
            </li>
          ))}
        </ul>
      )}

      <button onClick={() => openFor(null)} className="btn-ghost mt-3">
        <Icon name="plus" size={16} /> {copy.add}
      </button>

      <dialog ref={dlg} className="sheet" onClick={(e) => e.target === dlg.current && dlg.current?.close()}>
        <form
          key={formKey}
          className="space-y-4 p-5 pb-6"
          action={(fd) =>
            start(async () => {
              setError("");
              try {
                await savePlanItem(fd);
                dlg.current?.close();
              } catch {
                setError("Couldn't save. Check the name and amount.");
              }
            })
          }
        >
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold tracking-tight">{editing ? `Edit ${editing.label}` : copy.add}</h3>
            <button type="button" onClick={() => dlg.current?.close()} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full text-ink-2 hover:bg-surface-2">
              <Icon name="x" size={18} />
            </button>
          </div>
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="month" value={month} />
          {editing && <input type="hidden" name="id" value={editing.id} />}

          {!editing && (
            <div className="flex flex-wrap gap-2">
              {copy.suggestions.map((s) => (
                <button
                  type="button"
                  key={s[1]}
                  onClick={() => setVals({ emoji: s[0], label: s[1] })}
                  className={`rounded-full border px-3 py-1.5 text-sm transition ${vals.label === s[1] ? "border-brand bg-brand-soft text-brand" : "border-line text-ink-2 hover:bg-surface-2"}`}
                >
                  {s[0]} {s[1]}
                </button>
              ))}
            </div>
          )}

          <div className="flex gap-2">
            <input
              name="emoji"
              value={vals.emoji}
              onChange={(e) => setVals((v) => ({ ...v, emoji: e.target.value }))}
              maxLength={4}
              placeholder="🙂"
              aria-label="Emoji"
              className="input !w-16 text-center text-lg"
            />
            <input
              name="label"
              value={vals.label}
              onChange={(e) => setVals((v) => ({ ...v, label: e.target.value }))}
              required
              maxLength={40}
              placeholder="Name"
              aria-label="Name"
              className="input"
            />
          </div>

          <label className="flex items-baseline gap-2 rounded-2xl bg-surface-2 px-4 py-3.5">
            <span className="text-xl font-medium text-ink-2">{symbol}</span>
            <input
              name="amount"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              required
              defaultValue={editing?.amount ?? ""}
              placeholder="0"
              aria-label="Amount per month"
              className="no-spin w-full min-w-0 bg-transparent text-3xl font-semibold tracking-tight outline-none placeholder:text-ink-2/40"
            />
            <span className="text-sm text-ink-2">/ month</span>
          </label>

          {(!editing || (!editing.once)) && (
            <label className="flex items-center gap-2.5 text-sm">
              <input type="checkbox" name="once" className="h-4 w-4 accent-[var(--brand)]" />
              This month only ({monthName})
            </label>
          )}
          <p className="text-xs text-ink-2">
            {editing ? `Changes apply from ${monthName} onward. Earlier months stay as they were.` : `Starts in ${monthName} and repeats every month until you remove it.`}
          </p>

          {error && <p className="text-sm text-danger">{error}</p>}
          <button className="btn w-full !py-3.5 text-base" disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </button>
        </form>
      </dialog>
    </section>
  );
}
