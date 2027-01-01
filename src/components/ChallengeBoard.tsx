"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { removeDeposit, saveDeposits } from "@/app/actions";
import { POOL, suggestCombo } from "@/lib/challenge";
import { Icon } from "./Icons";

type Dep = { savedOn: string; destination: string };

export default function ChallengeBoard({
  unit,
  today,
  todayNumber,
  deposits,
  destinations,
  behind,
  locale,
  currency,
}: {
  unit: number;
  today: string;
  todayNumber: number; // can be < 1 or > 365 outside the challenge window
  deposits: Record<number, Dep>;
  destinations: string[];
  behind: number; // money behind schedule (0 if on track)
  locale: string;
  currency: string;
}) {
  const fmt = useMemo(() => new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: unit % 1 ? 2 : 0 }), [locale, currency, unit]);
  const [pending, start] = useTransition();
  const tileDlg = useRef<HTMLDialogElement>(null);
  const comboDlg = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [date, setDate] = useState(today);
  const [dest, setDest] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");

  const unused = useMemo(() => Array.from({ length: POOL }, (_, i) => i + 1).filter((n) => !deposits[n]), [deposits]);
  const combo = useMemo(() => {
    const target = Math.floor(Number(amount) / unit);
    return Number.isFinite(target) && target > 0 ? suggestCombo(unused, target) : null;
  }, [amount, unit, unused]);

  function openTile(n: number) {
    setOpen(n);
    setDate(today);
    setDest(deposits[n]?.destination ?? "");
    setError("");
    tileDlg.current?.showModal();
  }
  function openCombo(prefill = "") {
    setAmount(prefill);
    setDate(today);
    setDest("");
    setError("");
    comboDlg.current?.showModal();
  }
  function run(fn: () => Promise<void>, dlg: React.RefObject<HTMLDialogElement | null>) {
    start(async () => {
      setError("");
      try {
        await fn();
        dlg.current?.close();
      } catch {
        setError("Couldn't save. Try again.");
      }
    });
  }
  const random = () => unused.length && openTile(unused[Math.floor(Math.random() * unused.length)]);
  const todaysFree = todayNumber >= 1 && todayNumber <= POOL && !deposits[todayNumber];

  const destChips = (
    <div className="flex flex-wrap gap-2">
      {destinations.map((d) => (
        <button
          type="button"
          key={d}
          onClick={() => setDest(d)}
          className={`rounded-full border px-3 py-1.5 text-sm transition ${dest === d ? "border-brand bg-brand-soft text-brand" : "border-line text-ink-2 hover:bg-surface-2"}`}
        >
          {d}
        </button>
      ))}
    </div>
  );

  const header = (title: string, dlg: React.RefObject<HTMLDialogElement | null>) => (
    <div className="flex items-center justify-between">
      <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
      <button type="button" onClick={() => dlg.current?.close()} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full text-ink-2 hover:bg-surface-2">
        <Icon name="x" size={18} />
      </button>
    </div>
  );

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {todaysFree ? (
          <button className="btn" onClick={() => openTile(todayNumber)}>
            <Icon name="check" size={16} /> Save today&apos;s number · {fmt.format(todayNumber * unit)}
          </button>
        ) : (
          todayNumber >= 1 && todayNumber <= POOL && <span className="btn-ghost !cursor-default">Today&apos;s number is saved ✓</span>
        )}
        <button className="btn-ghost" onClick={() => openCombo()}>I have a lump sum</button>
        {behind > 0 && <button className="btn-ghost" onClick={() => openCombo(String(Math.ceil(behind)))}>Catch up · {fmt.format(behind)}</button>}
        <button className="btn-ghost" onClick={random} disabled={!unused.length}>Pick for me</button>
      </div>

      {/* The 365 tiles */}
      <div className="mt-4 grid gap-1.5" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(3rem, 1fr))" }}>
        {Array.from({ length: POOL }, (_, i) => i + 1).map((n) => {
          const dep = deposits[n];
          const missed = !dep && n < todayNumber;
          const isToday = n === todayNumber;
          return (
            <button
              key={n}
              onClick={() => openTile(n)}
              title={dep ? `Saved ${dep.savedOn}${dep.destination ? ` → ${dep.destination}` : ""}` : `${fmt.format(n * unit)}${missed ? " (missed)" : ""}`}
              aria-label={`${n}: ${dep ? "saved" : missed ? "missed" : "not saved"}`}
              className="grid aspect-square place-items-center rounded-xl text-[13px] font-semibold tabular-nums transition hover:brightness-110 active:scale-95"
              style={{
                background: dep ? "var(--brand)" : missed ? "color-mix(in oklab, #f2a600 20%, var(--surface))" : "var(--surface-2)",
                color: dep ? "var(--brand-ink)" : missed ? "var(--ink)" : "var(--ink-2)",
                boxShadow: isToday ? "0 0 0 2px var(--ink)" : "none",
              }}
            >
              {dep ? <Icon name="check" size={15} strokeWidth={3} /> : n}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-xs text-ink-2">
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-brand" /> Saved</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded" style={{ background: "color-mix(in oklab, #f2a600 35%, var(--surface))" }} /> Missed day</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-surface-2 ring-1 ring-line" /> Not yet</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-surface-2 ring-2 ring-ink" /> Today</span>
      </div>

      {/* Tile dialog */}
      <dialog ref={tileDlg} className="sheet" onClick={(e) => e.target === tileDlg.current && tileDlg.current?.close()}>
        {open !== null && (
          <div className="space-y-4 p-5 pb-6">
            {header(`Number ${open}`, tileDlg)}
            <div className="rounded-2xl bg-surface-2 px-4 py-5 text-center">
              <p className="text-4xl font-semibold tracking-tight">{fmt.format(open * unit)}</p>
              {deposits[open] && <p className="mt-1 text-sm text-ink-2">Saved on {deposits[open].savedOn}{deposits[open].destination && ` → ${deposits[open].destination}`}</p>}
            </div>
            {deposits[open] ? (
              <button
                disabled={pending}
                onClick={() => run(() => removeDeposit(open), tileDlg)}
                className="w-full rounded-xl border border-line py-3 font-medium text-danger hover:bg-danger/10"
              >
                Undo — mark as not saved
              </button>
            ) : (
              <>
                {destinations.length > 0 && <div><p className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-2">Saved to</p>{destChips}</div>}
                <div className="flex gap-2">
                  <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} aria-label="Date saved" className="input !w-auto" />
                  <input value={dest} onChange={(e) => setDest(e.target.value)} maxLength={40} placeholder="Where? (optional)" aria-label="Destination" className="input" />
                </div>
                {error && <p className="text-sm text-danger">{error}</p>}
                <button disabled={pending} onClick={() => run(() => saveDeposits([open], date, dest), tileDlg)} className="btn w-full !py-3.5 text-base">
                  {pending ? "Saving…" : `I saved ${fmt.format(open * unit)}`}
                </button>
              </>
            )}
          </div>
        )}
      </dialog>

      {/* Lump sum dialog */}
      <dialog ref={comboDlg} className="sheet" onClick={(e) => e.target === comboDlg.current && comboDlg.current?.close()}>
        <div className="space-y-4 p-5 pb-6">
          {header("Save a lump sum", comboDlg)}
          <p className="text-sm text-ink-2">Enter what you have and I&apos;ll pick unused numbers that add up to it.</p>
          <input
            type="number"
            inputMode="numeric"
            min="1"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Amount"
            aria-label="Amount to save"
            className="input no-spin text-2xl font-semibold"
            autoFocus
          />
          {combo && (
            <div className="rounded-2xl bg-surface-2 p-3.5">
              {combo.numbers.length === 0 ? (
                <p className="text-sm text-ink-2">No unused numbers fit.</p>
              ) : (
                <>
                  <p className="text-sm font-medium">
                    {combo.numbers.length} number{combo.numbers.length > 1 ? "s" : ""} · {fmt.format(combo.sum * unit)}
                    {!combo.exact && <span className="ml-1 font-normal text-ink-2">(closest without going over)</span>}
                  </p>
                  <div className="mt-2 flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
                    {combo.numbers.map((n) => (
                      <span key={n} className="rounded-lg bg-brand-soft px-2 py-1 text-xs font-semibold text-brand">{n}</span>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
          {destinations.length > 0 && <div><p className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-2">Saved to</p>{destChips}</div>}
          <div className="flex gap-2">
            <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} aria-label="Date saved" className="input !w-auto" />
            <input value={dest} onChange={(e) => setDest(e.target.value)} maxLength={40} placeholder="Where? (optional)" aria-label="Destination" className="input" />
          </div>
          {error && <p className="text-sm text-danger">{error}</p>}
          <button
            disabled={pending || !combo || combo.numbers.length === 0}
            onClick={() => combo && run(() => saveDeposits(combo.numbers, date, dest), comboDlg)}
            className="btn w-full !py-3.5 text-base"
          >
            {pending ? "Saving…" : "Mark these as saved"}
          </button>
        </div>
      </dialog>
    </>
  );
}
