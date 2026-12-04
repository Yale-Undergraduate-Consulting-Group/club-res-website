/* Theme, colours and number formatting. Pure functions of the chart state. */
import { DARK, LIGHT } from "./tokens";
import type { Cell, ChartState, ChartStyle } from "./types";

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export interface ChartTheme {
  dark: boolean;
  bg: string;
  surface: string;
  ink: string;
  ink2: string;
  muted: string;
  grid: string;
  axis: string;
  track: string;
  stripe: string;
  line: string;
}

export const TRANSPARENT = "rgba(0,0,0,0)";

/**
 * The chart's own colours (they follow the chosen chart background, not the app).
 * `exporting`: a white chart shows white on screen but exports (PNG, SVG, PDF, PowerPoint, copy, drag)
 * with a transparent background, and its separator lines turn transparent too so no white outline shows.
 */
export function chartTheme(s: ChartState, exporting = false): ChartTheme {
  const bg = s.style.background, dark = bg === "navy", mist = bg === "mist";
  const clear = exporting && (bg === "white" || (bg as string) === "transparent");
  return {
    dark,
    bg: clear ? TRANSPARENT : ({ white: "#ffffff", mist: "#ececec", navy: "#1c366a" }[bg] || "#ffffff"),
    surface: dark ? "#1c366a" : mist ? "#ececec" : clear ? TRANSPARENT : "#ffffff",
    // On light grounds every piece of chart text is YUCG text navy #00346b.
    ink: dark ? "#ffffff" : "#00346b",
    ink2: dark ? "#c6d2e2" : "#00346b",
    muted: dark ? "#97aac3" : "#00346b",
    grid: dark ? "rgba(255,255,255,0.22)" : "rgba(0,52,107,0.6)",
    axis: dark ? "rgba(255,255,255,0.45)" : "rgba(0,52,107,0.6)",
    track: dark ? "rgba(255,255,255,0.14)" : mist ? "#d9dce1" : "#e8ebef",
    stripe: dark ? "rgba(255,255,255,0.06)" : mist ? "#e2e4e8" : "#f3f5f7",
    line: dark ? "rgba(255,255,255,0.16)" : mist ? "#d2d6dc" : "#e1e4e8",
  };
}

export const colorAt = (s: ChartState, i: number, t: ChartTheme) => s.style.colors[i] || (t.dark ? DARK : LIGHT)[((i % 8) + 8) % 8];

/** Text colour that reads on a given fill. */
export function onColor(hex: string) {
  const h = hex.replace("#", "");
  if (h.length < 6) return "#fff";
  const [r, g, b] = [0, 2, 4]
    .map((i) => parseInt(h.substr(i, 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "#0f1f33" : "#ffffff";
}

export function rampAt(ramp: string[], f: number) {
  f = Math.max(0, Math.min(1, isNaN(f) ? 1 : f));
  const seg = (ramp.length - 1) * f, i = Math.min(ramp.length - 2, Math.floor(seg)), k = seg - i;
  const a = ramp[i].match(/\w\w/g)!.map((h) => parseInt(h, 16)), b = ramp[i + 1].match(/\w\w/g)!.map((h) => parseInt(h, 16));
  return "#" + a.map((v, j) => Math.round(v + (b[j] - v) * k).toString(16).padStart(2, "0")).join("");
}

/** Number formatter with the chart's prefix, suffix, decimals and "shorten large numbers" settings. */
export function makeFmt(st: ChartStyle, axis = false) {
  return (v: unknown): string => {
    if (v === null || v === undefined || v === "" || v === "-" || isNaN(+(v as number))) return "";
    let n = +(v as number), suf = "";
    if (st.compact) {
      const a = Math.abs(n);
      if (a >= 1e9) { n /= 1e9; suf = "B"; } else if (a >= 1e6) { n /= 1e6; suf = "M"; } else if (a >= 1e3) { n /= 1e3; suf = "K"; }
    }
    const d = clamp(+st.decimals || 0, 0, 4);
    const s = Math.abs(n).toLocaleString("en-US", {
      minimumFractionDigits: axis ? 0 : suf ? Math.min(d, 1) : d,
      maximumFractionDigits: suf ? Math.max(d, 1) : d,
    });
    return (n < 0 ? "−" : "") + (st.prefix || "") + s + suf + (st.suffix || "");
  };
}

/** A cell as a number, or "-" (ECharts' "no value"). */
export const val = (r: Cell[], c: number): number | "-" => {
  const v = r[c];
  return v === "" || v === null || v === undefined || isNaN(+v) ? "-" : +v;
};
export const numOrNull = (v: unknown): number | null =>
  v === "" || v === null || v === undefined || isNaN(+(v as number)) ? null : +(v as number);

/** "1,250", "$4.2", "59%", "(12)" → numbers. */
export const parseNum = (s: unknown): number | null => {
  const t = String(s ?? "").trim();
  if (t === "") return null;
  const neg = /^\(.*\)$/.test(t);
  const n = parseFloat(t.replace(/[,$€£¥%\s()]/g, "").replace("−", "-"));
  return isNaN(n) ? null : neg ? -n : n;
};

export const fileName = (s: ChartState, ext: string) =>
  ((s.title || "yucg-chart").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "yucg-chart") + "." + ext;
