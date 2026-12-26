import { useEffect, useState } from "react";

import type { ClockFormat } from "@/lib/prefs";

export interface ClockDisplayProps {
  format: ClockFormat;
  showSeconds: boolean;
}

const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"] as const;
const MONTHS = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
] as const;

const pad2 = (n: number) => String(n).padStart(2, "0");

export function ClockDisplay({ format, showSeconds }: ClockDisplayProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timerId = 0;

    const scheduleNext = () => {
      const current = new Date();
      setNow(current);
      const msUntilNext = showSeconds
        ? 1000 - current.getMilliseconds()
        : (60 - current.getSeconds()) * 1000 - current.getMilliseconds();
      timerId = window.setTimeout(scheduleNext, Math.max(50, msUntilNext));
    };

    scheduleNext();
    return () => window.clearTimeout(timerId);
  }, [showSeconds]);

  const rawHours = now.getHours();
  const is12h = format === "12h";
  const displayHours = is12h ? rawHours % 12 || 12 : rawHours;
  const period = rawHours >= 12 ? "PM" : "AM";

  const timeText = showSeconds
    ? `${pad2(displayHours)}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`
    : `${pad2(displayHours)}:${pad2(now.getMinutes())}`;

  const dateText = `${WEEKDAYS[now.getDay()]} · ${pad2(now.getDate())} ${MONTHS[now.getMonth()]}`;

  return (
    <div className="flex flex-col items-center text-center select-none">
      <div className="relative inline-flex items-baseline justify-center">
        <time
          dateTime={now.toISOString()}
          aria-label={timeText}
          className="font-serif font-normal text-[var(--ink)] tracking-normal leading-[0.95] tabular-nums text-[clamp(5.25rem,14.5vw,9.5rem)]"
        >
          {[...timeText].map((char, i) => (
            <span
              key={i}
              aria-hidden="true"
              className={`wave-glyph inline-block text-center ${
                char === ":" ? "w-[0.20em]" : "w-[0.43em]"
              }`}
              style={{ animationDelay: `${i * 32}ms` }}
            >
              {char}
            </span>
          ))}
        </time>
        {is12h ? (
          <span
            className="wave-glyph absolute left-full bottom-[0.14em] ml-2 inline-block font-mono text-[13px] font-medium tracking-[0.08em] text-[var(--ink-secondary)]"
            style={{ animationDelay: `${timeText.length * 32}ms` }}
          >
            {period}
          </span>
        ) : null}
      </div>
      <p
        className="wave-glyph mt-2 mr-[-0.12em] font-mono text-[13px] font-normal tracking-[0.12em] tabular-nums text-[var(--ink-secondary)]"
        style={{ animationDelay: "180ms" }}
      >
        {dateText}
      </p>
    </div>
  );
}
