/*
 * Data visualization: the whole studio. Left: Chart / Data / Design tabs. Right: the live chart.
 * Top: undo, files and exports. It runs entirely in the browser: the draft is kept in
 * localStorage and charts are saved or opened as files, so nothing reaches the server.
 */
import * as echarts from "echarts";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { buildOption } from "../../lib/charts/engine";
import { cleanCustomGeo, prepGeo, type FeatureCollection, type GeoEntry } from "../../lib/charts/maps";
import type { MapRegion } from "../../lib/charts/types";
import { ChartPanel } from "./ChartPanel";
import { DataPanel } from "./DataPanel";
import { DesignPanel } from "./DesignPanel";
import { Stage } from "./Stage";
import { Toolbar } from "./Toolbar";
import { useChartHistory } from "./useChartHistory";

type Tab = "chart" | "data" | "design";
const TABS: [Tab, string][] = [["chart", "Chart"], ["data", "Data"], ["design", "Design"]];
const TAB_KEY = "yucg-tab";
const CUSTOM_GEO_KEY = "yucg-custom-geo";
const registerMap = (name: string, fc: FeatureCollection) => echarts.registerMap(name, fc as never);

// Built-in map outlines ship as hashed files beside the page's code and load on first use.
const MAP_URLS = import.meta.glob<string>("../../lib/charts/maps/*.json", { query: "?url", import: "default", eager: true });
const mapUrl = (region: MapRegion) => MAP_URLS[`../../lib/charts/maps/${region}.json`];

interface CustomMap { fc: FeatureCollection; entry: GeoEntry }
export interface StudioModal { title: string; body: React.ReactNode }

function savedTab(): Tab {
  try { const t = localStorage.getItem(TAB_KEY); if (TABS.some(([id]) => id === t)) return t as Tab; } catch { /* storage blocked */ }
  return "chart";
}
function savedCustomMap(): CustomMap | null {
  try {
    const g = localStorage.getItem(CUSTOM_GEO_KEY);
    if (g) { const fc = JSON.parse(g) as FeatureCollection; return { fc, entry: prepGeo("custom", fc, registerMap) }; }
  } catch { /* none saved */ }
  return null;
}

export default function ChartStudio() {
  const h = useChartHistory();
  const S = h.state;
  const [tab, setTab] = useState<Tab>(savedTab);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [modal, setModal] = useState<StudioModal | null>(null);
  const [fontsReady, setFontsReady] = useState(0);

  const say = useCallback((m: string) => {
    setToast(m);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    // Charts are drawn in Lato: redraw once the font has loaded so text is measured with it.
    Promise.all([400, 700].map((w) => document.fonts.load(`${w} 16px "Lato"`))).then(() => setFontsReady((n) => n + 1)).catch(() => {});
    return () => { if (toastTimer.current) clearTimeout(toastTimer.current); };
  }, []);
  const pickTab = useCallback((t: Tab) => { setTab(t); try { localStorage.setItem(TAB_KEY, t); } catch { /* storage blocked */ } }, []);

  /* ---------- Map outlines: built-in regions load on first use ---------- */
  const [geos, setGeos] = useState<Partial<Record<MapRegion, GeoEntry | "failed">>>({});
  const inFlight = useRef<Set<MapRegion>>(new Set());
  const [customMap, setCustomMap] = useState<CustomMap | null>(savedCustomMap);
  const region = S.map?.region || "canada";
  useEffect(() => {
    if (S.type !== "geomap" || region === "custom" || inFlight.current.has(region)) return;
    inFlight.current.add(region);
    fetch(mapUrl(region))
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((fc: FeatureCollection) => setGeos((g) => ({ ...g, [region]: prepGeo(region, fc, registerMap) })))
      .catch(() => setGeos((g) => ({ ...g, [region]: "failed" })));
  }, [S.type, region]);

  const loadCustomGeo = (json: unknown, name: string) => {
    const fc = cleanCustomGeo(json);
    setCustomMap({ fc, entry: prepGeo("custom", fc, registerMap) });
    try { localStorage.setItem(CUSTOM_GEO_KEY, JSON.stringify(fc)); } catch { /* too large for storage: still used this session */ }
    h.update((d) => { d.map.region = "custom"; });
    say(`Loaded ${fc.features.length} areas from ${name}`);
    return fc;
  };

  const loaded = region === "custom" ? customMap?.entry : geos[region];
  const geo = S.type === "geomap" && loaded && loaded !== "failed" ? loaded : null;
  const geoMessage = region === "custom" && !customMap
    ? "Upload a GeoJSON file under Data → Map region to draw your own area."
    : loaded === "failed" ? "This map could not be loaded. Reload the page to try again." : "Loading map…";

  const built = useMemo(
    () => buildOption(S, { animate: true, geo, geoMessage }),
    // fontsReady: rebuild once Lato has loaded so text is measured with it
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [S, geo, geoMessage, fontsReady],
  );

  /* ---------- Keyboard: undo / redo ---------- */
  const { undo, redo } = h;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod || e.key.toLowerCase() !== "z") return;
      const el = e.target as HTMLElement;
      // A text field keeps its own undo; the data table's cells use the chart's.
      if (el.closest("input,textarea,select") && !el.closest(".datagrid")) return;
      e.preventDefault();
      if (e.shiftKey) redo(); else undo();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  return (
    <div className="charts-app">
      <Toolbar h={h} geo={geo} say={say} setModal={setModal} />
      <div className="main">
        <aside className="side">
          <div className="tabs" role="tablist">
            {TABS.map(([id, name]) => (
              <button key={id} className="tab" role="tab" id={`t-${id}`} aria-selected={tab === id} aria-controls={`p-${id}`} onClick={() => pickTab(id)}>{name}</button>
            ))}
          </div>
          <div className="pane" id="p-chart" role="tabpanel" aria-labelledby="t-chart" hidden={tab !== "chart"}>
            <ChartPanel h={h} say={say} />
          </div>
          <div className="pane" id="p-data" role="tabpanel" aria-labelledby="t-data" hidden={tab !== "data"}>
            <DataPanel h={h} say={say} mapReport={built.mapReport} customGeo={customMap?.fc || null} loadCustomGeo={loadCustomGeo} />
          </div>
          <div className="pane" id="p-design" role="tabpanel" aria-labelledby="t-design" hidden={tab !== "design"}>
            <DesignPanel h={h} />
          </div>
        </aside>
        <Stage h={h} option={built.option} geo={geo} say={say} />
      </div>
      {modal && (
        <div className="modal" onClick={(e) => { if (e.target === e.currentTarget) setModal(null); }}>
          <div className="mbox" role="dialog" aria-modal="true" aria-label={modal.title}>
            <h3>{modal.title}</h3>
            {modal.body}
            <div className="mrow"><button className="btn" onClick={() => setModal(null)}>Done</button></div>
          </div>
        </div>
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
