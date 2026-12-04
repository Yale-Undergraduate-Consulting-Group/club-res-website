import { useEffect, useState } from "react";
import { chartTheme, colorAt } from "../../lib/charts/format";
import { AXIS_TYPES, BRAND, TINTS } from "../../lib/charts/tokens";
import type { Background, ChartState, ChartStyle, ChartType, LegendPos } from "../../lib/charts/types";
import type { ChartHistory } from "./useChartHistory";

/** Is a control listed for these chart types shown? "axis" = charts with ordinary axes. */
function shownFor(type: ChartType, list: string[]) {
  return list.includes(type) || (list.includes("axis") && AXIS_TYPES.includes(type) && !["pictogram", "progress-bar"].includes(type));
}

function chipNames(S: ChartState): string[] {
  if (["pie", "donut", "progress-ring"].includes(S.type)) return S.data.rows.map((r) => String(r[0] || "—"));
  if (["progress-bar", "pictogram"].includes(S.type)) return [S.data.headers[1] || "Value"];
  if (S.type === "table") return ["Header row"];
  if (S.type === "heatmap" || S.type === "geomap") return [];
  if (S.type === "scatter") return S.data.headers.slice(2).map(String);
  return S.data.headers.slice(1).map((h, i) => String(h || `Series ${i + 1}`));
}

export function DesignPanel({ h }: { h: ChartHistory }) {
  const S = h.state, st = S.style;
  const [pop, setPop] = useState<{ i: number; left: number; top: number } | null>(null);
  useEffect(() => {
    if (!pop) return;
    const close = () => setPop(null);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [pop]);

  const setStyle = <K extends keyof ChartStyle>(k: K, v: ChartStyle[K], mode: "now" | "soon" = "now") => h.update((d) => { d.style[k] = v; }, mode);
  const text = (k: "title" | "subtitle" | "source") => ({ value: S[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => { const v = e.target.value; h.update((d) => { d[k] = v; }, "soon"); } });
  const styleText = (k: "prefix" | "suffix" | "xTitle" | "yTitle" | "vMin" | "vMax") => ({ value: st[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setStyle(k, e.target.value, "soon") });
  const num = (k: "decimals" | "max") => ({ value: st[k] as number | string, onChange: (e: React.ChangeEvent<HTMLInputElement>) => setStyle(k, (e.target.value === "" ? "" : +e.target.value) as number, "soon") });
  const toggle = (k: "grid" | "labels" | "smooth" | "markers" | "compact") => ({ checked: !!st[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setStyle(k, e.target.checked) });
  const range = (k: "gap" | "hole") => ({ value: st[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setStyle(k, +e.target.value, "soon"), onPointerUp: () => h.commit() });

  const t = chartTheme(S);
  const names = chipNames(S);
  const shaded = S.type === "heatmap" || S.type === "geomap";
  const setColor = (c: string, mode: "now" | "soon" = "now") => pop && h.update((d) => { d.style.colors[pop.i] = c; }, mode);
  const cur = pop ? colorAt(S, pop.i, t) : "#1c366a";

  return (
    <>
      <div className="sec">
        <h2>Text</h2>
        <div className="field"><label htmlFor="f-title">Title</label><input className="inp" id="f-title" {...text("title")} /></div>
        <div className="field"><label htmlFor="f-subtitle">Subtitle</label><input className="inp" id="f-subtitle" {...text("subtitle")} /></div>
        <div className="field"><label htmlFor="f-source">Source note</label><input className="inp" id="f-source" placeholder="Source: YUCG analysis" {...text("source")} /></div>
        <div className="field">
          <span className="lbl">Title alignment</span>
          <div className="seg">
            {(["left", "center"] as const).map((v) => <button key={v} aria-pressed={st.align === v} onClick={() => setStyle("align", v)}>{v === "left" ? "Left" : "Center"}</button>)}
          </div>
        </div>
        <p className="hint">Charts are always set in Lato, in YUCG navy, with no logo.</p>
      </div>

      <div className="sec">
        <h2>Colours</h2>
        {shaded ? (
          <p className="hint">Shading runs from pale blue to YUCG navy. Set the low and high ends with Axes → Scale min and Scale max.</p>
        ) : (
          <>
            <div className="chips">
              {names.slice(0, 24).map((n, i) => {
                const c = colorAt(S, i, t);
                return (
                  <button key={i} className="chip" onClick={(e) => {
                    e.stopPropagation();
                    const r = e.currentTarget.getBoundingClientRect();
                    setPop({ i, left: Math.min(r.left, innerWidth - 252), top: Math.min(r.bottom + 6, innerHeight - 260) });
                  }}>
                    <i style={{ background: c }} /><span>{n}</span><code>{c.toUpperCase()}</code>
                  </button>
                );
              })}
            </div>
            <button className="btn" style={{ alignSelf: "flex-start" }} onClick={() => h.update((d) => { d.style.colors = {}; })}>Reset to YUCG palette</button>
          </>
        )}
      </div>

      <div className="sec">
        <h2>Background</h2>
        <div className="bgs">
          {([["white", "#fff", "White"], ["mist", "#ececec", "Mist"], ["navy", "#1c366a", "Navy"]] as [Background, string, string][]).map(([v, c, n]) => (
            <button key={v} className="bgsw" aria-pressed={st.background === v} onClick={() => setStyle("background", v)}><i style={{ background: c }} />{n}</button>
          ))}
        </div>
      </div>

      <div className="sec">
        <h2>Layout</h2>
        <div className="field">
          <span className="lbl">Legend</span>
          <div className="seg">
            {([["top", "Top"], ["bottom", "Bottom"], ["right", "Right"], ["none", "Off"]] as [LegendPos, string][]).map(([v, n]) => (
              <button key={v} aria-pressed={st.legend === v} onClick={() => setStyle("legend", v)}>{n}</button>
            ))}
          </div>
        </div>
        {shownFor(S.type, ["axis"]) && <label className="tog">Gridlines<input type="checkbox" {...toggle("grid")} /></label>}
        <label className="tog">Data labels<input type="checkbox" {...toggle("labels")} /></label>
        {shownFor(S.type, ["line", "area", "area-stacked"]) && <label className="tog">Smooth lines<input type="checkbox" {...toggle("smooth")} /></label>}
        {shownFor(S.type, ["line", "area", "area-stacked"]) && <label className="tog">Point markers<input type="checkbox" {...toggle("markers")} /></label>}
        {shownFor(S.type, ["column", "column-stacked", "bar", "bar-stacked"]) && (
          <div className="rng"><label htmlFor="f-gap">Space between bars</label><input type="range" id="f-gap" min={5} max={80} step={1} {...range("gap")} /><output>{st.gap}%</output></div>
        )}
        {shownFor(S.type, ["donut"]) && (
          <div className="rng"><label htmlFor="f-hole">Donut hole</label><input type="range" id="f-hole" min={25} max={80} step={1} {...range("hole")} /><output>{st.hole}%</output></div>
        )}
      </div>

      <div className="sec">
        <h2>Numbers</h2>
        <div className="row3">
          <div className="field"><label htmlFor="f-prefix">Prefix</label><input className="inp" id="f-prefix" placeholder="$" {...styleText("prefix")} /></div>
          <div className="field"><label htmlFor="f-suffix">Suffix</label><input className="inp" id="f-suffix" placeholder="%" {...styleText("suffix")} /></div>
          <div className="field"><label htmlFor="f-dec">Decimals</label><input className="inp" type="number" min={0} max={4} id="f-dec" {...num("decimals")} /></div>
        </div>
        <label className="tog">Shorten large numbers (12K, 3.4M)<input type="checkbox" {...toggle("compact")} /></label>
        {shownFor(S.type, ["progress-ring", "progress-bar", "pictogram"]) && (
          <div className="field"><label htmlFor="f-pmax">Full scale (what counts as 100%)</label><input className="inp" type="number" id="f-pmax" {...num("max")} /></div>
        )}
      </div>

      {shownFor(S.type, ["axis", "heatmap", "geomap"]) && (
        <div className="sec">
          <h2>Axes</h2>
          {shownFor(S.type, ["axis", "heatmap"]) && (
            <div className="row2">
              <div className="field"><label htmlFor="f-xt">Horizontal axis title</label><input className="inp" id="f-xt" {...styleText("xTitle")} /></div>
              <div className="field"><label htmlFor="f-yt">Vertical axis title</label><input className="inp" id="f-yt" {...styleText("yTitle")} /></div>
            </div>
          )}
          {shownFor(S.type, ["column", "column-stacked", "bar", "bar-stacked", "line", "area", "area-stacked", "scatter", "heatmap", "geomap"]) && (
            <div className="row2">
              <div className="field"><label htmlFor="f-min">Scale min</label><input className="inp" id="f-min" placeholder="Auto" {...styleText("vMin")} /></div>
              <div className="field"><label htmlFor="f-max">Scale max</label><input className="inp" id="f-max" placeholder="Auto" {...styleText("vMax")} /></div>
            </div>
          )}
        </div>
      )}

      {pop && (
        <div className="pop" style={{ left: pop.left, top: pop.top }} onClick={(e) => e.stopPropagation()}>
          <span className="lbl">YUCG colours</span>
          <div className="sw">
            {BRAND.map((b) => <button key={b.h} title={`${b.n} ${b.h}`} aria-label={b.n} style={{ background: b.h }} aria-pressed={b.h.toLowerCase() === cur.toLowerCase()} onClick={() => { setColor(b.h); setPop(null); }} />)}
          </div>
          <span className="lbl">Tints</span>
          <div className="sw">
            {TINTS.map((c) => <button key={c} title={c} aria-label={`Tint ${c}`} style={{ background: c }} aria-pressed={c.toLowerCase() === cur.toLowerCase()} onClick={() => { setColor(c); setPop(null); }} />)}
          </div>
          <div className="field">
            <label htmlFor="popCustom">Custom</label>
            <input type="color" className="sqcolor" id="popCustom" value={cur.length === 7 ? cur : "#1c366a"}
              onChange={(e) => setColor(e.target.value, "soon")} onBlur={() => h.commit()} />
          </div>
        </div>
      )}
    </>
  );
}
