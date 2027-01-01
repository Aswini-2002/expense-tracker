/** Small ring showing how much of the budget is used. Sits on the dark hero card. */
export default function BudgetRing({ pct, over, label = "used" }: { pct: number; over: boolean; label?: string }) {
  const R = 34;
  const C = 2 * Math.PI * R;
  return (
    <div className="relative h-24 w-24 shrink-0" role="img" aria-label={`${Math.round(pct)}% ${label}`}>
      <svg viewBox="0 0 84 84" className="h-full w-full -rotate-90">
        <circle cx="42" cy="42" r={R} fill="none" stroke="rgb(255 255 255 / 0.18)" strokeWidth="8" />
        <circle
          cx="42"
          cy="42"
          r={R}
          fill="none"
          stroke={over ? "#ffb4ad" : "#fff"}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${(Math.min(pct, 100) / 100) * C} ${C}`}
          style={{ transition: "stroke-dasharray .6s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-tight">
        <span className="text-xl font-semibold tracking-tight">{Math.round(pct)}%</span>
        <span className="text-[10px] uppercase tracking-wide text-white/70">{label}</span>
      </div>
    </div>
  );
}
