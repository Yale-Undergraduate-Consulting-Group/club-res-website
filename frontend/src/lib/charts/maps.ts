/* Map outlines: loading the built-in regions from /public/maps, custom GeoJSON uploads, and matching place names. */
import { clamp } from "./format";
import type { MapRegion } from "./types";

export interface GeoEntry {
  mapName: string;
  asp: number;
  /** normalised name → name as written in the GeoJSON */
  index: Map<string, string>;
  ratio: number;
}
export interface MapReport {
  matched: number;
  total: number;
  unmatched: string[];
}

interface Feature {
  type: "Feature";
  geometry: { type: string; coordinates: unknown } | null;
  properties?: Record<string, unknown> | null;
}
export interface FeatureCollection {
  type: "FeatureCollection";
  features: Feature[];
}

const GEO_ASPECT: Record<string, number> = { world: 0.8, europe: 0.62, usa: 0.8, canada: 0.55 };

export const normName = (v: unknown) =>
  String(v ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim().replace(/^the /, "");

const ALIAS: Record<string, string> = {
  on: "ontario", qc: "quebec", que: "quebec", bc: "british columbia", ab: "alberta", mb: "manitoba", sk: "saskatchewan", ns: "nova scotia", nb: "new brunswick", nl: "newfoundland and labrador", nfld: "newfoundland and labrador", newfoundland: "newfoundland and labrador", pe: "prince edward island", pei: "prince edward island", yt: "yukon", "yukon territory": "yukon", nt: "northwest territories", nwt: "northwest territories", nu: "nunavut",
  al: "alabama", ak: "alaska", az: "arizona", ar: "arkansas", ca: "california", co: "colorado", ct: "connecticut", de: "delaware", dc: "district of columbia", "washington dc": "district of columbia", "washington d c": "district of columbia", fl: "florida", ga: "georgia", hi: "hawaii", id: "idaho", il: "illinois", in: "indiana", ia: "iowa", ks: "kansas", ky: "kentucky", la: "louisiana", me: "maine", md: "maryland", ma: "massachusetts", mi: "michigan", mn: "minnesota", ms: "mississippi", mo: "missouri", mt: "montana", ne: "nebraska", nv: "nevada", nh: "new hampshire", nj: "new jersey", nm: "new mexico", ny: "new york", nc: "north carolina", nd: "north dakota", oh: "ohio", ok: "oklahoma", or: "oregon", pa: "pennsylvania", pr: "puerto rico", ri: "rhode island", sc: "south carolina", sd: "south dakota", tn: "tennessee", tx: "texas", ut: "utah", vt: "vermont", va: "virginia", wa: "washington", wv: "west virginia", wi: "wisconsin", wy: "wyoming",
  usa: "united states", us: "united states", "u s": "united states", "u s a": "united states", "united states of america": "united states", america: "united states", uk: "united kingdom", "u k": "united kingdom", britain: "united kingdom", "great britain": "united kingdom", england: "united kingdom", uae: "united arab emirates", "russian federation": "russia", korea: "south korea", "republic of korea": "south korea", "korea republic of": "south korea", "czech republic": "czechia", "ivory coast": "cote d ivoire", drc: "democratic republic of the congo", "dr congo": "democratic republic of the congo", "republic of the congo": "congo", "viet nam": "vietnam", burma: "myanmar", swaziland: "eswatini", "east timor": "timor leste", macedonia: "north macedonia", holland: "netherlands", "the netherlands": "netherlands", prc: "china", "mainland china": "china", "iran islamic republic of": "iran", "syrian arab republic": "syria", "lao pdr": "laos", bosnia: "bosnia and herzegovina", turkiye: "turkey",
};

export function geoMatch(geo: GeoEntry, label: string): string | null {
  const n = normName(label);
  return geo.index.get(n) || geo.index.get(ALIAS[n] || "") || null;
}

let customCount = 0;

/** Measures a FeatureCollection, registers it with ECharts and returns the entry the engine draws from. */
export function prepGeo(key: MapRegion, fc: FeatureCollection, registerMap: (name: string, fc: FeatureCollection) => void): GeoEntry {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const walk = (c: unknown): void => {
    if (!Array.isArray(c)) return;
    if (typeof c[0] === "number") {
      const [x, y] = c as number[];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    } else c.forEach(walk);
  };
  fc.features.forEach((f) => f.geometry && walk(f.geometry.coordinates));
  const lonLat = Math.abs(x0) <= 360 && Math.abs(x1) <= 360 && Math.abs(y0) <= 90 && Math.abs(y1) <= 90;
  const asp = GEO_ASPECT[key] || (lonLat ? clamp(Math.cos((((y0 + y1) / 2) * Math.PI) / 180), 0.45, 1) : 1);
  const index = new Map<string, string>();
  fc.features.forEach((f) => { const nm = f.properties?.name; if (nm != null) index.set(normName(nm), String(nm)); });
  const mapName = key === "custom" ? "yucg-custom-" + ++customCount : "yucg-" + key;
  registerMap(mapName, fc);
  return { mapName, asp, index, ratio: Math.max(0.05, ((x1 - x0) * asp) / Math.max(1e-9, y1 - y0)) };
}

const NAME_KEYS = ["name", "NAME", "Name", "name_en", "NAME_EN", "NAME_1", "NAME_2", "NAMELSAD", "NAME_LONG", "AREA_NAME", "label", "LABEL", "title", "neighbourhood", "neighborhood", "district", "DISTRICT", "region", "REGION", "county", "COUNTY", "ward", "WARD", "city", "CITY"];

/**
 * Cleans an uploaded GeoJSON into polygons named by their most likely name property.
 * Throws Error("topojson" | "format" | "nopoly") for files it can't use.
 */
export function cleanCustomGeo(j: unknown): FeatureCollection {
  const o = j as { type?: string; features?: Feature[] } | null;
  const fc = o?.type === "FeatureCollection" ? (o as FeatureCollection) : o?.type === "Feature" ? { type: "FeatureCollection" as const, features: [o as unknown as Feature] } : null;
  if (!fc) throw new Error(o?.type === "Topology" ? "topojson" : "format");
  const feats = (fc.features || []).filter((f) => f && f.geometry && /Polygon/.test(f.geometry.type));
  if (!feats.length) throw new Error("nopoly");
  const props = feats[0].properties || {};
  let key = NAME_KEYS.find((k) => typeof props[k] === "string");
  if (!key) key = Object.keys(props).find((k) => typeof props[k] === "string" && new Set(feats.map((f) => f.properties?.[k])).size > feats.length * 0.8);
  return {
    type: "FeatureCollection",
    features: feats.map((f, i) => ({ type: "Feature", geometry: f.geometry, properties: { name: String((key && f.properties?.[key]) ?? `Area ${i + 1}`) } })),
  };
}
