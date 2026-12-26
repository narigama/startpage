import { useMemo } from "react";

import { hairlineMaskStyle, hoverMaskStyle } from "@/lib/dither-ui";
import type { QuickLink } from "@/lib/prefs";

export interface QuickLinksBarProps {
  links: QuickLink[];
  ditherCell: number;
}

export function QuickLinksBar({ links, ditherCell }: QuickLinksBarProps) {
  const hairlineStyle = useMemo(
    () => hairlineMaskStyle(ditherCell, 0.28),
    [ditherCell],
  );
  const hoverFillStyle = useMemo(() => hoverMaskStyle(ditherCell), [ditherCell]);

  if (links.length === 0) {
    return null;
  }

  const hairlineHeight = Math.max(2, ditherCell);

  return (
    <nav
      aria-label="Quick links"
      className="fixed inset-x-0 bottom-0 z-10 pb-5 px-6 flex flex-col items-center pointer-events-none"
    >
      <div
        className="wave-glyph relative w-full max-w-xl mx-auto mb-2.5 overflow-hidden"
        style={{ height: `${hairlineHeight}px`, animationDelay: "320ms" }}
        aria-hidden="true"
      >
        <div className="absolute inset-0 bg-[var(--ink)]" style={hairlineStyle} />
      </div>
      <ul className="theme-transition pointer-events-auto inline-flex flex-wrap items-center justify-center gap-x-0.5 gap-y-0.5 max-w-3xl mx-auto px-1.5 py-0.5 rounded-[6px] bg-[var(--paper)]/92 border border-[var(--hairline)]">
        {links.map((link, index) => (
          <li
            key={link.id}
            className="wave-glyph"
            style={{ animationDelay: `${260 + index * 80}ms` }}
          >
            <a
              href={link.url}
              className="group relative overflow-hidden inline-flex items-center min-h-[36px] px-3 py-1.5 rounded-[4px] font-mono text-[13px] text-[var(--ink)] transition-transform duration-150 active:scale-[0.98]"
            >
              <span
                aria-hidden="true"
                className="absolute inset-0 bg-[var(--ink)] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150 pointer-events-none"
                style={hoverFillStyle}
              />
              {index < 9 ? (
                <span className="relative text-[11px] text-[var(--ink-secondary)] mr-1.5 tabular-nums">
                  {index + 1}
                </span>
              ) : null}
              <span className="relative">{link.label}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
