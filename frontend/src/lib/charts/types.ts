/** Everything about one chart lives in a single ChartState object. The UI edits it; the engine draws from it. */

export type ChartType =
  | "column"
  | "column-stacked"
  | "bar"
  | "bar-stacked"
  | "line"
  | "area"
  | "area-stacked"
  | "pie"
  | "donut"
  | "scatter"
  | "pictogram"
  | "progress-ring"
  | "progress-bar"
  | "heatmap"
  | "geomap"
  | "table";

export type Cell = string | number | null;

export interface ChartData {
  /** Column 0 holds labels; every other column is a series. */
  headers: string[];
  /** rows[r][0] is the label (string); rows[r][c > 0] is a number or null. */
  rows: Cell[][];
}

export type Background = "white" | "mist" | "navy";
export type LegendPos = "top" | "bottom" | "right" | "none";
export type MapRegion = "canada" | "usa" | "europe" | "world" | "custom";

export interface ChartStyle {
  font: string;
  align: "left" | "center";
  mark: boolean;
  /** Per-series colour overrides, keyed by series index. */
  colors: Record<string, string>;
  background: Background;
  legend: LegendPos;
  grid: boolean;
  labels: boolean;
  smooth: boolean;
  markers: boolean;
  radius: number;
  gap: number;
  hole: number;
  prefix: string;
  suffix: string;
  decimals: number;
  compact: boolean;
  max: number;
  xTitle: string;
  yTitle: string;
  /** "" = automatic */
  vMin: string;
  vMax: string;
  /** Series (by name) drawn dotted, e.g. read as dotted off a converted image. */
  dotted?: Record<string, boolean>;
}

export interface ChartState {
  type: ChartType;
  map: { region: MapRegion };
  title: string;
  subtitle: string;
  source: string;
  data: ChartData;
  size: { w: number; h: number };
  style: ChartStyle;
}

/** What a template or a loaded file may set; missing fields fall back to defaults. */
export interface ChartSeed {
  type?: ChartType;
  map?: { region: MapRegion };
  title?: string;
  subtitle?: string;
  source?: string;
  data?: ChartData;
  size?: { w: number; h: number };
  style?: Partial<ChartStyle>;
}

export interface Template {
  name: string;
  note: string;
  s: ChartSeed;
}
