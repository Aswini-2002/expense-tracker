"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Icon, type IconName } from "./Icons";

const links: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Today", icon: "today" },
  { href: "/plan", label: "Plan", icon: "plan" },
  { href: "/cards", label: "Cards", icon: "card" },
  { href: "/savings", label: "Savings", icon: "savings" },
  { href: "/history", label: "History", icon: "history" },
  { href: "/settings", label: "Settings", icon: "settings" },
];

// On phones the bottom bar keeps five slots: the first four plus a More menu.
const MAIN = 4;

export default function NavLinks({ variant }: { variant: "side" | "tabs" }) {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  const [menu, setMenu] = useState(false);

  if (variant === "tabs") {
    const more = links.slice(MAIN);
    const moreActive = more.some((l) => active(l.href));
    return (
      <>
        {links.slice(0, MAIN).map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active(l.href) ? "page" : undefined}
            className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium transition ${
              active(l.href) ? "text-brand" : "text-ink-2"
            }`}
          >
            <span className={`rounded-full px-3 py-1 transition ${active(l.href) ? "bg-brand-soft" : ""}`}>
              <Icon name={l.icon} size={22} />
            </span>
            {l.label}
          </Link>
        ))}
        <div className="relative flex flex-1">
          <button
            type="button"
            aria-expanded={menu}
            onClick={() => setMenu((m) => !m)}
            className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium transition ${moreActive || menu ? "text-brand" : "text-ink-2"}`}
          >
            <span className={`rounded-full px-3 py-1 transition ${moreActive || menu ? "bg-brand-soft" : ""}`}>
              <Icon name="more" size={22} />
            </span>
            More
          </button>
          {menu && (
            <>
              <button type="button" aria-label="Close menu" className="fixed inset-0 z-30 cursor-default" onClick={() => setMenu(false)} />
              <div className="absolute bottom-full right-2 z-40 mb-2 w-44 rounded-2xl border border-line bg-surface p-1.5 shadow-lg">
                {more.map((l) => (
                  <Link
                    key={l.href}
                    href={l.href}
                    onClick={() => setMenu(false)}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${active(l.href) ? "bg-brand-soft text-brand" : "text-ink hover:bg-surface-2"}`}
                  >
                    <Icon name={l.icon} />
                    {l.label}
                  </Link>
                ))}
              </div>
            </>
          )}
        </div>
      </>
    );
  }

  return (
    <>
      {links.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          aria-current={active(l.href) ? "page" : undefined}
          className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
            active(l.href) ? "bg-brand-soft text-brand" : "text-ink-2 hover:bg-surface-2 hover:text-ink"
          }`}
        >
          <Icon name={l.icon} />
          {l.label}
        </Link>
      ))}
    </>
  );
}
