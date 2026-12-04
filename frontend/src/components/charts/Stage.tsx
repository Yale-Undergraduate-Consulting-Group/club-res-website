/* The live chart: drawn as SVG, scaled to fit, resizable by its handles, and draggable straight onto a slide. */
import * as echarts from "echarts";
import { useCallback, useEffect, useRef, useState } from "react";
import type { EOption } from "../../lib/charts/engine";
import { slidePng } from "../../lib/charts/export";
import { clamp, fileName } from "../../lib/charts/format";
import type { GeoEntry } from "../../lib/charts/maps";
import { SIZES } from "../../lib/charts/tokens";
import type { ChartHistory } from "./useChartHistory";

interface Props {
  h: ChartHistory;
  option: EOption;
  geo: GeoEntry | null;
  say: (m: string) => void;
}

export function Stage({ h, option, geo, say }: Props) {
  const S = h.state, { w, h: ht } = S.size;
  const chartEl = useRef<HTMLDivElement>(null);
  const chart = useRef<echarts.ECharts | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [dragSrc, setDragSrc] = useState("");
  const [dragging, setDragging] = useState(false);
  const ghost = useRef<HTMLImageElement>(null);
  const dragDirty = useRef(true);

  useEffect(() => {
    const c = echarts.init(chartEl.current!, null, { renderer: "svg", width: w, height: ht });
    chart.current = c;
    return () => { c.dispose(); chart.current = null; };
    // created once; size changes go through resize below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const c = chart.current;
    if (!c) return;
    if (c.getWidth() !== w || c.getHeight() !== ht) c.resize({ width: w, height: ht, animation: { duration: 0 } });
    c.setOption(option, { notMerge: true, lazyUpdate: false });
    dragDirty.current = true;
  }, [option, w, ht]);

  /* A transparent PNG of the chart sits over the preview; dragging it hands the OS a real image. */
  const get = h.get;
  const refreshDrag = useCallback(() => {
    try { setDragSrc(slidePng(get(), geo, 2)); dragDirty.current = false; } catch { /* keep the previous image */ }
  }, [get, geo]);
  useEffect(() => {
    const id = setTimeout(refreshDrag, 400);
    return () => clearTimeout(id);
  }, [option, refreshDrag]);

  /* Fit the chart into the stage without ever stretching it. */
  const fit = useCallback(() => {
    const el = stage.current;
    if (!el) return;
    const cs = getComputedStyle(el);
    const availW = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 10;
    const availH = window.innerWidth <= 860 ? Infinity : el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 80;
    setScale(Math.min(1, availW / w, availH / ht));
  }, [w, ht]);
  useEffect(() => {
    fit();
    const ro = new ResizeObserver(fit);
    if (stage.current) ro.observe(stage.current);
    return () => ro.disconnect();
  }, [fit]);

  const setSize = (nw: number, nh: number, mode: "now" | "soon" | "none" = "now") =>
    h.update((d) => { d.size = { w: Math.round(clamp(nw, 240, 2400)), h: Math.round(clamp(nh, 200, 2400)) }; }, mode);
  const startResize = (ax: number, ay: number) => (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    const sx = e.clientX, sy = e.clientY, w0 = w, h0 = ht, sc = scale;
    const move = (ev: PointerEvent) => setSize(w0 + (ax * (ev.clientX - sx)) / sc, h0 + (ay * (ev.clientY - sy)) / sc, "none");
    const up = () => { handle.removeEventListener("pointermove", move); handle.removeEventListener("pointerup", up); h.commit(); };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
  };
  const sizeKey = `${w}x${ht}`;

  return (
    <section className="stagecol">
      <div className="sbar">
        <label className="lbl" htmlFor="sizeSel">Size</label>
        <select className="sel" id="sizeSel" value={SIZES.some((o) => o.value === sizeKey) ? sizeKey : "custom"}
          onChange={(e) => { if (e.target.value === "custom") return; const [nw, nh] = e.target.value.split("x").map(Number); setSize(nw, nh); }}>
          {SIZES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          <option value="custom">Custom</option>
        </select>
        <input key={`w${w}`} className="inp" type="number" min={240} max={2400} aria-label="Width in pixels" defaultValue={w} onBlur={(e) => setSize(+e.target.value || w, ht)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
        <span className="hint">×</span>
        <input key={`h${ht}`} className="inp" type="number" min={200} max={2400} aria-label="Height in pixels" defaultValue={ht} onBlur={(e) => setSize(w, +e.target.value || ht)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
        <span className="dim">Zoom {Math.round(scale * 100)}%</span>
      </div>
      <div className="ghost" aria-hidden="true">
        {dragSrc && <img ref={ghost} src={dragSrc} alt="" />}
      </div>
      <div className="stage" ref={stage}>
        <div className={"fwrap" + (dragging ? " dragging" : "")} style={{ width: w * scale, height: ht * scale, marginTop: 18, marginBottom: 44 }}>
          <div className="frame" style={{ width: w, height: ht, transform: `scale(${scale})` }}>
            <div className="chart" ref={chartEl} />
            {dragSrc && (
              // A generated data URL: the operating system receives a real image on drag.
              <img className="drag-img" src={dragSrc} alt="Chart preview. Drag onto a PowerPoint slide." draggable
                onPointerDown={() => { if (dragDirty.current) refreshDrag(); }}
                onContextMenu={() => { if (dragDirty.current) refreshDrag(); }}
                onDragStart={(e) => {
                  setDragging(true);
                  const g = ghost.current;
                  if (g) { try { e.dataTransfer.setDragImage(g, 130, Math.max(20, g.offsetHeight / 2)); } catch { /* default drag image */ } }
                  try { e.dataTransfer.setData("DownloadURL", `image/png:${fileName(S, "png")}:${dragSrc}`); } catch { /* not Chrome */ }
                  e.dataTransfer.effectAllowed = "copy";
                }}
                onDragEnd={(e) => { setDragging(false); if (e.dataTransfer.dropEffect !== "none") say("Chart dropped. It keeps the chart’s exact size and colours."); }} />
            )}
          </div>
          <span className="dragpill">Drag the chart straight onto a slide</span>
          <div className="handle" title="Drag to resize" onPointerDown={startResize(1, 1)} />
          <div className="handle r" title="Drag to resize width" onPointerDown={startResize(1, 0)} />
          <div className="handle b" title="Drag to resize height" onPointerDown={startResize(0, 1)} />
          <span className="sizetag">{w} × {ht}</span>
        </div>
      </div>
    </section>
  );
}
