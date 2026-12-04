/* YUCG brand values used by the chart engine. These match yucg-brand/tokens.json; change them there first. */
import type { ChartType } from "./types";

export const BRAND = [
  { n: "Navy", h: "#1c366a" },
  { n: "Blue", h: "#1164a3" },
  { n: "Slate", h: "#445469" },
  { n: "Mist", h: "#ececec" },
  { n: "White", h: "#ffffff" },
];
export const TINTS = ["#0b1f3a", "#3d7fc4", "#7aa7d6", "#c4d4e8", "#909ab1", "#dfe6ef"];

/** Fixed series order from the YUCG navy / blue / slate family. Dark and light steps alternate so neighbours stay distinct. */
export const LIGHT = ["#1c366a", "#3465a8", "#7aa7d6", "#445469", "#909ab1", "#c4d4e8", "#0b1f3a", "#dfe6ef"];
export const DARK = ["#7aa7d6", "#ececec", "#3d7fc4", "#909ab1", "#c4d4e8", "#5d6f88", "#1164a3", "#8fa3bd"];
export const HEAT_LIGHT = ["#f1f5fa", "#c4d4e8", "#7aa7d6", "#1164a3", "#1c366a"];
export const HEAT_DARK = ["#0f4580", "#3d7fc4", "#7aa7d6", "#c4d4e8", "#ffffff"];

/** All chart and slide text on light grounds. */
export const TEXT_NAVY = "#00346b";

/** Charts are always set in Lato. */
export const CHART_FONT = "Lato";

export const PERSON =
  "path://M12 1.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM3.5 22.5v-2.8c0-4.3 3.8-7.2 8.5-7.2s8.5 2.9 8.5 7.2v2.8z";

/** [id, menu name, 40 × 28 icon markup] */
export const TYPES: [ChartType, string, string][] = [
  ["column", "Column", '<rect x="4" y="12" width="6" height="14"/><rect x="13" y="5" width="6" height="21"/><rect x="22" y="9" width="6" height="17"/><rect x="31" y="15" width="6" height="11"/>'],
  ["column-stacked", "Stacked Column", '<rect x="5" y="14" width="7" height="12"/><rect x="5" y="8" width="7" height="5" opacity=".45"/><rect x="16" y="10" width="7" height="16"/><rect x="16" y="3" width="7" height="6" opacity=".45"/><rect x="27" y="16" width="7" height="10"/><rect x="27" y="9" width="7" height="6" opacity=".45"/>'],
  ["bar", "Bar", '<rect x="3" y="3" width="30" height="5"/><rect x="3" y="11" width="22" height="5"/><rect x="3" y="19" width="14" height="5"/>'],
  ["bar-stacked", "Stacked Bar", '<rect x="3" y="3" width="18" height="5"/><rect x="22" y="3" width="12" height="5" opacity=".45"/><rect x="3" y="11" width="13" height="5"/><rect x="17" y="11" width="10" height="5" opacity=".45"/><rect x="3" y="19" width="9" height="5"/><rect x="13" y="19" width="8" height="5" opacity=".45"/>'],
  ["line", "Line", '<path d="M3 22 12 14l8 5 9-12 8 4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="miter" stroke-linecap="butt"/>'],
  ["area", "Area", '<path d="M3 22 12 14l8 5 9-12 8 4v15H3z" opacity=".3"/><path d="M3 22 12 14l8 5 9-12 8 4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="miter"/>'],
  ["area-stacked", "Stacked Area", '<path d="M3 18 13 12l10 4 14-8v18H3z" opacity=".4"/><path d="M3 23 13 19l10 2 14-5v10H3z"/>'],
  ["pie", "Pie", '<path d="M20 14V3a11 11 0 0 1 10.4 14.6z"/><path d="M20 14 30.4 17.6A11 11 0 1 1 20 3z" opacity=".45"/>'],
  ["donut", "Donut", '<circle cx="20" cy="14" r="9.5" fill="none" stroke="currentColor" stroke-width="5" opacity=".4"/><path d="M20 4.5a9.5 9.5 0 0 1 9 12.5" fill="none" stroke="currentColor" stroke-width="5"/>'],
  ["scatter", "Scatter", '<circle cx="8" cy="20" r="2.6"/><circle cx="14" cy="15" r="2.6"/><circle cx="21" cy="17" r="2.6"/><circle cx="26" cy="9" r="2.6"/><circle cx="33" cy="6" r="2.6"/>'],
  ["pictogram", "Pictogram", '<g><circle cx="7" cy="8" r="3"/><path d="M2 21v-3c0-3 2.4-5 5-5s5 2 5 5v3z"/><circle cx="20" cy="8" r="3"/><path d="M15 21v-3c0-3 2.4-5 5-5s5 2 5 5v3z"/><circle cx="33" cy="8" r="3" opacity=".3"/><path d="M28 21v-3c0-3 2.4-5 5-5s5 2 5 5v3z" opacity=".3"/></g>'],
  ["progress-ring", "Progress Rings", '<circle cx="11" cy="14" r="7" fill="none" stroke="currentColor" stroke-width="3" opacity=".25"/><path d="M11 7a7 7 0 1 1-6.6 9.3" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="butt"/><circle cx="29" cy="14" r="7" fill="none" stroke="currentColor" stroke-width="3" opacity=".25"/><path d="M29 7a7 7 0 0 1 6 10.6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="butt"/>'],
  ["progress-bar", "Progress Bars", '<rect x="3" y="5" width="34" height="5" opacity=".25"/><rect x="3" y="5" width="26" height="5"/><rect x="3" y="17" width="34" height="5" opacity=".25"/><rect x="3" y="17" width="15" height="5"/>'],
  ["heatmap", "Heat Map", '<rect x="3" y="3" width="10" height="6.5" opacity=".25"/><rect x="15" y="3" width="10" height="6.5" opacity=".6"/><rect x="27" y="3" width="10" height="6.5"/><rect x="3" y="11" width="10" height="6.5" opacity=".6"/><rect x="15" y="11" width="10" height="6.5"/><rect x="27" y="11" width="10" height="6.5" opacity=".4"/><rect x="3" y="19" width="10" height="6.5"/><rect x="15" y="19" width="10" height="6.5" opacity=".25"/><rect x="27" y="19" width="10" height="6.5" opacity=".6"/>'],
  ["geomap", "Map", '<path d="M3 6l9-3 8 3 8-3 9 3v19l-9-3-8 3-8-3-9 3z" opacity=".25"/><path d="M12 3l8 3v19l-8-3z" opacity=".7"/><path d="M20 6l8-3v19l-8 3z"/>'],
  ["table", "Table", '<rect x="3" y="3" width="34" height="6"/><rect x="3" y="11" width="34" height="4" opacity=".3"/><rect x="3" y="17" width="34" height="4" opacity=".15"/><rect x="3" y="23" width="34" height="3" opacity=".3"/>'],
];

export const AXIS_TYPES: ChartType[] = ["column", "column-stacked", "bar", "bar-stacked", "line", "area", "area-stacked", "scatter", "pictogram", "progress-bar"];

/** "Fitted", "Forecast", "Projected", "Predicted", "Estimate" series draw dotted, in the colour of their actual series. */
export const MODEL_SERIES = /\b(fitted|fit|forecast|projected|projection|predicted|prediction|estimated?|model(l?ed)?|target)\b/i;
export const seriesBaseName = (n: string) =>
  n.replace(MODEL_SERIES, "").replace(/\b(actual|observed|real)\b/i, "").replace(/\s+/g, " ").trim().toLowerCase();

export const SIZES = [
  { value: "960x540", label: "Slide 16:9" },
  { value: "800x600", label: "Slide 4:3" },
  { value: "720x720", label: "Square post" },
  { value: "800x480", label: "Report figure" },
  { value: "540x960", label: "Story / portrait" },
];
