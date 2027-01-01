"use client";

import { useState } from "react";

export type Slice = {
  key: string;
  name: string;
  emoji: string;
  color: string;
  amount: number;
  amountLabel: string;
  percent: number;
};

/** Donut + legend. Hovering either one highlights the matching slice. */
export default function CategoryBreakdown({ slices, totalLabel }: { slices: Slice[]; totalLabel: string }) {
  const [hover, setHover] = useState<string | null>(null);
  const total = slices.reduce((s, x) => s + x.amount, 0);

  const R = 52;
  const C = 2 * Math.PI * R;
  const GAP = slices.length > 1 ? 2.5 : 0; // surface gap between segments
  const starts = slices.map((_, i) => slices.slice(0, i).reduce((a, x) => a + (x.amount / total) * C, 0));

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row">
      <div className="relative h-44 w-44 shrink-0">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" role="img" aria-label="Spending by category">
          <circle cx="70" cy="70" r={R} fill="none" stroke="var(--line)" strokeWidth="16" />
          {slices.map((s, i) => {
            const len = (s.amount / total) * C;
            const seg = Math.max(len - GAP, 0.5);
            return (
              <circle
                key={s.key}
                cx="70"
                cy="70"
                r={R}
                fill="none"
                stroke={s.color}
                strokeWidth={hover === s.key ? 19 : 16}
                strokeDasharray={`${seg} ${C - seg}`}
                strokeDashoffset={-starts[i]}
                opacity={hover && hover !== s.key ? 0.3 : 1}
                style={{ transition: "opacity .15s, stroke-width .15s" }}
                onMouseEnter={() => setHover(s.key)}
                onMouseLeave={() => setHover(null)}
              >
                <title>{`${s.name}: ${s.amountLabel} (${s.percent}%)`}</title>
              </circle>
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          {(() => {
            const h = slices.find((s) => s.key === hover);
            return (
              <>
                <span className="text-[11px] font-medium uppercase tracking-wide text-ink-2">{h ? h.name : "Total"}</span>
                <span className="mt-0.5 text-lg font-semibold tracking-tight">{h ? h.amountLabel : totalLabel}</span>
                {h && <span className="text-xs text-ink-2">{h.percent}%</span>}
              </>
            );
          })()}
        </div>
      </div>

      <ul className="w-full min-w-0 flex-1 space-y-1">
        {slices.map((s) => (
          <li
            key={s.key}
            onMouseEnter={() => setHover(s.key)}
            onMouseLeave={() => setHover(null)}
            className={`flex items-center gap-3 rounded-xl px-2.5 py-2 transition ${hover === s.key ? "bg-surface-2" : ""}`}
          >
            <span className="h-3 w-3 shrink-0 rounded-[4px]" style={{ background: s.color }} />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">
              {s.emoji} {s.name}
            </span>
            <span className="text-sm font-semibold tabular-nums">{s.amountLabel}</span>
            <span className="w-9 text-right text-xs tabular-nums text-ink-2">{s.percent}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
