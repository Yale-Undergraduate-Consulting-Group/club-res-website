import type { ChartSeed, ChartState, ChartStyle, Template } from "./types";

export const DEFAULT_STYLE: ChartStyle = {
  font: "Lato", align: "center", mark: false, colors: {}, background: "white", legend: "top", grid: true, labels: false,
  smooth: false, markers: false, radius: 0, gap: 35, hole: 58, prefix: "", suffix: "", decimals: 0, compact: false, max: 100,
  xTitle: "", yTitle: "", vMin: "", vMax: "",
};

export const TEMPLATES: Template[] = [
  { name: "Actual vs. Fitted", note: "Line · model fit, dotted fitted series", s: { type: "line", title: "Turkey Arrivals from USA & Canada: Actual vs. Fitted (Pooled HAC)", subtitle: "", source: "",
    data: { headers: ["Year", "Canada Actual", "Canada Fitted", "USA Actual", "USA Fitted"], rows: [["2009", 0.15, 0.16, 0.67, 0.49], ["2010", 0.15, 0.18, 0.64, 0.51], ["2011", 0.19, 0.17, 0.76, 0.61], ["2012", 0.18, 0.16, 0.77, 0.62], ["2013", 0.19, 0.14, 0.78, 0.66], ["2014", 0.19, 0.15, 0.79, 0.68], ["2015", 0.19, 0.11, 0.8, 0.55], ["2016", 0.1, 0.14, 0.46, 0.7], ["2017", 0.08, 0.13, 0.33, 0.84], ["2018", 0.11, 0.13, 0.45, 0.71], ["2019", 0.14, 0.15, 0.58, 0.8], ["2020", 0.03, 0.05, 0.14, 0.27], ["2021", 0.07, 0.12, 0.37, 0.67], ["2022", 0.19, 0.23, 1.01, 1.0], ["2023", 0.24, 0.17, 1.34, 0.7], ["2024", 0.3, 0.12, 1.45, 0.52]] }, style: { decimals: 1, yTitle: "Arrivals (Millions)", vMin: "0" } } },
  { name: "Market Sizing", note: "Grouped columns · revenue by segment", s: { type: "column", title: "Ontario EdTech revenue by segment", subtitle: "Example data · CAD billions", source: "Source: YUCG analysis (illustrative figures)",
    data: { headers: ["Segment", "2024", "2025E"], rows: [["K–12", 4.2, 4.8], ["Higher education", 6.1, 6.9], ["Corporate learning", 3.4, 4.1], ["Test prep", 1.2, 1.3]] }, style: { prefix: "$", suffix: "B", decimals: 1 } } },
  { name: "Growth Trend", note: "Line · monthly active users", s: { type: "line", title: "Client app monthly active users", subtitle: "Example data · thousands of users", source: "Source: Client analytics export",
    data: { headers: ["Month", "Pilot city", "Rollout cities"], rows: [["Jan", 12, 4], ["Feb", 14, 6], ["Mar", 15.5, 9], ["Apr", 17, 13], ["May", 18.2, 18], ["Jun", 21, 24], ["Jul", 23.5, 29], ["Aug", 24, 35]] }, style: { labels: false, suffix: "K", decimals: 0, grid: true } } },
  { name: "Survey Results", note: "Bar · share of respondents", s: { type: "bar", title: "What students want from campus food services", subtitle: "Example data · % of 412 respondents, multiple answers allowed", source: "Source: YUCG student survey, Fall term",
    data: { headers: ["Priority", "Respondents"], rows: [["Lower prices", 68], ["Longer hours", 54], ["More vegetarian options", 41], ["Faster checkout", 37], ["Mobile ordering", 29]] }, style: { suffix: "%", legend: "none", grid: false } } },
  { name: "Market Share", note: "Donut · share by competitor", s: { type: "donut", title: "Canadian meal-kit market share", subtitle: "Example data · % of 2025 revenue", source: "Source: YUCG estimates",
    data: { headers: ["Company", "Share"], rows: [["Company A", 38], ["Company B", 27], ["Company C", 14], ["Company D", 9], ["Other", 12]] }, style: { suffix: "%", legend: "right" } } },
  { name: "Engagement Progress", note: "Progress rings · workstream status", s: { type: "progress-ring", title: "Engagement progress by workstream", subtitle: "Example data · % complete, week 6 of 10", source: "",
    data: { headers: ["Workstream", "% complete"], rows: [["Market research", 90], ["Customer interviews", 75], ["Financial model", 55], ["Recommendations", 20]] }, style: { suffix: "%", max: 100, legend: "none" } } },
  { name: "Option Scorecard", note: "Table · comparing recommendations", s: { type: "table", title: "Strategic options scorecard", subtitle: "Example data · scored 1–5, higher is better", source: "Source: Team workshop",
    data: { headers: ["Option", "Impact", "Feasibility", "Cost", "Overall"], rows: [["Expand to Quebec", 5, 3, 2, 3.3], ["Launch subscription tier", 4, 4, 4, 4.0], ["Partner with campus retailers", 3, 5, 4, 4.0], ["Build mobile app", 4, 2, 2, 2.7]] }, style: { decimals: 1 } } },
  { name: "People Reached", note: "Pictogram · members by year", s: { type: "pictogram", title: "YUCG members by academic year", subtitle: "Example data · each figure is one member slot out of 60", source: "",
    data: { headers: ["Year", "Members"], rows: [["2022–23", 24], ["2023–24", 33], ["2024–25", 41], ["2025–26", 52]] }, style: { max: 60, legend: "none" } } },
  { name: "Heat Map", note: "Heat map · satisfaction by faculty and service", s: { type: "heatmap", title: "Student satisfaction by faculty and service", subtitle: "Example data · % satisfied, 412 respondents", source: "Source: YUCG student survey, Fall term",
    data: { headers: ["Faculty", "Dining", "Libraries", "Advising", "Career centre", "Housing"], rows: [["Arts", 62, 81, 55, 48, 59], ["Business", 58, 77, 71, 83, 61], ["Engineering", 49, 74, 52, 69, 44], ["Science", 66, 85, 60, 57, 52], ["Health", 71, 79, 74, 62, 67]] }, style: { suffix: "%", legend: "top", radius: 3 } } },
  { name: "Regional Map", note: "Map · respondents by province", s: { type: "geomap", map: { region: "canada" }, title: "Survey respondents by province", subtitle: "Example data · number of respondents", source: "Source: YUCG student survey, Fall term",
    data: { headers: ["Province", "Respondents"], rows: [["Ontario", 182], ["Quebec", 64], ["British Columbia", 71], ["Alberta", 48], ["Manitoba", 14], ["Saskatchewan", 11], ["Nova Scotia", 12], ["New Brunswick", 6], ["Newfoundland and Labrador", 3], ["Prince Edward Island", 1]] }, style: { legend: "right", labels: false } } },
  { name: "Price vs. Satisfaction", note: "Scatter · competitor positioning", s: { type: "scatter", title: "Price and satisfaction across gyms near campus", subtitle: "Example data", source: "Source: Google reviews, YUCG pricing survey",
    data: { headers: ["Gym", "Monthly price ($)", "Rating (1–5)"], rows: [["Campus Rec", 25, 3.9], ["FitHub", 45, 4.2], ["Iron Works", 60, 4.6], ["Pulse", 38, 3.6], ["Peak Climb", 85, 4.8], ["City Fitness", 30, 3.3]] }, style: { xTitle: "Monthly price ($)", yTitle: "Average rating", vMin: "3", labels: true, legend: "none" } } },
];

/** A new chart state from a seed. Always a deep copy, so templates are never mutated. */
export function fresh(seed: ChartSeed = {}): ChartState {
  const base: ChartState = {
    type: "column", map: { region: "canada" }, title: "", subtitle: "", source: "",
    data: { headers: ["Label", "Value"], rows: [] }, size: { w: 960, h: 540 }, style: { ...DEFAULT_STYLE, colors: {} },
  };
  const s: ChartState = JSON.parse(JSON.stringify({ ...base, ...seed }));
  s.style = { ...DEFAULT_STYLE, colors: {}, ...JSON.parse(JSON.stringify(seed.style || {})) };
  return s;
}

/** House style: charts are always Lato with no logo, whatever a saved file says. */
export function enforceHouseStyle(s: ChartState): ChartState {
  s.style.font = "Lato";
  s.style.mark = false;
  if (!s.map) s.map = { region: "canada" };
  if (!s.style.colors) s.style.colors = {};
  if ((s.style.background as string) === "transparent") s.style.background = "white";
  return s;
}

/** Accepts a saved .json chart file (or a bare state) and returns a valid state, or null. */
export function stateFromFile(parsed: unknown): ChartState | null {
  const p = parsed as { chart?: unknown } | null;
  const c = (p && typeof p === "object" && "chart" in p ? p.chart : p) as Partial<ChartState> | null;
  if (!c || !c.data?.headers || !Array.isArray(c.data.rows)) return null;
  const s = fresh({});
  Object.assign(s, c);
  s.style = { ...DEFAULT_STYLE, ...(c.style || {}) };
  return enforceHouseStyle(s);
}
