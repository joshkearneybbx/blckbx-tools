import type { Compared } from "./api";

export function formatNumber(n: number | null | undefined): string {
  if (n === null || n === undefined) return "–";
  return n.toLocaleString("en-GB");
}

export function formatPercent(x: number | null | undefined, digits = 1): string {
  if (x === null || x === undefined) return "–";
  const pct = x * 100;
  // Whole numbers read better once they are big enough.
  return `${pct >= 10 ? Math.round(pct) : pct.toFixed(digits).replace(/\.0$/, "")}%`;
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined) return "–";
  const s = Math.round(seconds);
  if (s < 60) return `${s} sec`;
  const m = Math.floor(s / 60);
  const rest = s % 60;
  return rest ? `${m} min ${rest} sec` : `${m} min`;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

export type Tone = "good" | "bad" | "neutral";

/**
 * "Up 12% on the 30 days before". For numbers where lower is better
 * (unsubscribes), pass lowerIsBetter so a fall shows as good news.
 */
export function describeChange(c: Compared, compareLabel: string, lowerIsBetter = false): { text: string; tone: Tone } {
  if (c.value === null) return { text: "", tone: "neutral" };
  if (c.previous === null || c.previous === 0) {
    return c.value === 0
      ? { text: `None in ${compareLabel} either`, tone: "neutral" }
      : { text: "No earlier numbers to compare with yet", tone: "neutral" };
  }
  if (c.change === null || Math.abs(c.change) < 0.005) {
    return { text: `About the same as ${compareLabel}`, tone: "neutral" };
  }
  const up = c.change > 0;
  const pct = Math.abs(c.change) * 100;
  const amount = pct >= 10 ? Math.round(pct) : pct.toFixed(1).replace(/\.0$/, "");
  const good = lowerIsBetter ? !up : up;
  return {
    text: `${up ? "Up" : "Down"} ${amount}% on ${compareLabel} (${formatNumber(c.previous)})`,
    tone: good ? "good" : "bad",
  };
}
