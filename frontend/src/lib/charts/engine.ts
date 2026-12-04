/*
 * Layout engine: turns a ChartState into an ECharts option, in the YUCG house style.
 * The chart is re-laid-out for its size (never stretched): title, subtitle, legend, axis labels and footer
 * are measured and the plot area takes what is left.
 *
 * Pure apart from the map registry: the same state always gives the same option.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- ECharts options are deeply dynamic */
import { CHART_FONT, HEAT_DARK, HEAT_LIGHT, MODEL_SERIES, PERSON, seriesBaseName } from "./tokens";
import { chartTheme, clamp, colorAt, makeFmt, numOrNull, onColor, rampAt, TRANSPARENT, val } from "./format";
import type { ChartState } from "./types";
import type { GeoEntry, MapReport } from "./maps";
import { geoMatch } from "./maps";

export type EOption = Record<string, any>;

export interface BuildContext {
  /** Draw for export: a white chart becomes transparent. */
  exporting?: boolean;
  /** Animate changes (live preview only). */
  animate?: boolean;
  /** The loaded outline for a map chart, if ready. */
  geo?: GeoEntry | null;
  /** Message shown in place of a map that is loading or failed. */
  geoMessage?: string;
}

export interface BuildResult {
  option: EOption;
  mapReport: MapReport | null;
}

const esc = (v: unknown) => String(v ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

export function buildOption(S: ChartState, ctx: BuildContext = {}): BuildResult {
  const st = { ...S.style, font: CHART_FONT, mark: false }; // house style: Lato, no logo, whatever a saved chart says
  const t = chartTheme(S, !!ctx.exporting), type = S.type;
  const W = S.size.w, H = S.size.h, font = `"${st.font}", "Helvetica Neue", Arial, sans-serif`;
  const base = clamp(Math.min(W, H) / 36, 10, 22), pad = Math.round(clamp(Math.min(W, H) * 0.055, 14, 64));
  const fmt = makeFmt(st, false), afmt = makeFmt(st, true);
  const { headers, rows } = S.data;
  const cats = rows.map((r) => String(r[0] ?? ""));
  const cols = headers.slice(1).map((h, i) => ({ name: String(h || `Series ${i + 1}`), idx: i + 1 }));
  const R = 0; // square corners everywhere, to match the YUCG site
  const isPieLike = type === "pie" || type === "donut";
  const nSeries = isPieLike ? rows.length : cols.length;
  const legendOn = st.legend !== "none" && (isPieLike || type === "heatmap" || type === "geomap" ||
    (nSeries > 1 && ["column", "column-stacked", "bar", "bar-stacked", "line", "area", "area-stacked", "scatter"].includes(type)));
  const isDotted = (name: string) => MODEL_SERIES.test(name) || !!(S.style.dotted && S.style.dotted[name]);
  const color = (i: number) => colorAt(S, i, t);
  let mapReport: MapReport | null = null;

  const graphic: EOption[] = [];
  const tAlign = st.align === "center";
  // Centred text is anchored on the middle of the chart and aligned with `textAlign`, the name a graphic
  // text style reads (`align` is ignored there, so wrapped lines stayed left-aligned). `left: "center"`
  // centres the element's box instead, and echarts 6 makes that box as wide as `style.width` once a line
  // height is set, which puts the text at the left edge.
  const tPos = tAlign ? { x: W / 2 } : { left: pad };
  const tText = tAlign ? "center" : "left";
  let y = pad;
  const fitSize = (text: string, size: number, minSize: number, weightK: number) => {
    const avail = W - pad * 2, est = String(text).length * size * weightK;
    return est > avail ? Math.max(minSize, (size * avail) / est) : size;
  };
  const titleSize = S.title ? fitSize(S.title, base * 1.6, base * 1.05, 0.52) : base * 1.6;
  const subSize = S.subtitle ? fitSize(S.subtitle, base * 0.98, base * 0.9, 0.47) : base * 0.98;
  const srcSize = base * 0.78;
  if (S.title) {
    graphic.push({ type: "text", ...tPos, top: y, style: { text: S.title, fill: t.ink, font: `700 ${titleSize}px ${font}`, width: W - pad * 2, overflow: "truncate", lineHeight: titleSize * 1.2, textAlign: tText } });
    y += titleSize * 1.35;
  }
  if (S.subtitle) { // long subtitles wrap onto up to three lines instead of shrinking or being cut off
    const subLines = clamp(Math.ceil((String(S.subtitle).length * subSize * 0.47) / (W - pad * 2)), 1, 3);
    graphic.push({ type: "text", ...tPos, top: y, style: { text: S.subtitle, fill: t.ink2, font: `400 ${subSize}px ${font}`, width: W - pad * 2, overflow: subLines > 1 ? "break" : "truncate", lineHeight: subSize * 1.3, textAlign: tText } });
    y += subSize * 1.3 * subLines + subSize * 0.3;
  }
  const legendTop = y + base * 0.45;
  if (S.title || S.subtitle) y += base * 0.9;
  if (legendOn && st.legend === "top") y += base * 2.2;
  let bottom = pad;
  const footer = !!S.source;
  if (S.source) graphic.push({ type: "text", left: pad, bottom: pad * 0.6 + base * 0.1, style: { text: S.source, fill: t.muted, font: `400 ${srcSize}px ${font}`, width: W - pad * 2, overflow: "truncate" } });
  const footH = srcSize * 1.9;
  if (footer) bottom += footH;
  if (legendOn && st.legend === "bottom") bottom += base * 2.2;
  let right = pad;
  let legendW = 0;
  if (legendOn && st.legend === "right" && (type === "heatmap" || type === "geomap")) { legendW = base * 5.5; right += legendW + base; }
  else if (legendOn && st.legend === "right") {
    const names = isPieLike ? cats : cols.map((c) => c.name);
    legendW = Math.min(W * 0.32, Math.max(...names.map((n) => n.length), 4) * base * 0.56 + base * 2.2);
    right += legendW + base;
  }

  const L = { left: pad, top: y, width: W - pad - right, height: H - y - bottom };
  const legend: EOption = {
    show: legendOn, type: "scroll", icon: "rect", itemWidth: base * 0.95, itemHeight: base * 0.95, itemGap: base * 1.1,
    textStyle: { color: t.ink2, fontFamily: font, fontSize: base * 0.88 }, pageTextStyle: { color: t.muted }, pageIconColor: t.ink2,
    ...(st.legend === "right"
      ? { orient: "vertical", right: pad, top: "middle", width: legendW }
      : st.legend === "bottom"
        ? { orient: "horizontal", left: tAlign ? "center" : pad, bottom: pad + (footer ? footH : 0) }
        : { orient: "horizontal", left: tAlign ? "center" : pad - 4, top: legendTop }),
  };

  const opt: EOption = {
    backgroundColor: t.bg, animation: !!ctx.animate, animationDuration: 450, animationDurationUpdate: 350,
    textStyle: { fontFamily: font, color: t.ink },
    tooltip: { trigger: "item", backgroundColor: "#0f1f33", borderWidth: 0, padding: [8, 12], textStyle: { color: "#fff", fontFamily: font, fontSize: 13 }, valueFormatter: fmt, extraCssText: "box-shadow:0 4px 12px rgba(0,0,0,.2);border-radius:0;" },
    legend, graphic, series: [],
  };

  const labelStyle = { color: t.ink2, fontFamily: font, fontSize: base * 0.82, fontWeight: 600 };
  const charW = (sz: number) => sz * 0.56;
  const textW = (str: unknown, sz: number) => String(str).length * charW(sz);
  const maxValW = (vals: unknown[], sz: number) => Math.max(0, ...vals.filter((v) => v !== "-" && v !== null && v !== "").map((v) => textW(fmt(v), sz))) + base * 0.8;
  const catSz = base * 0.85, slot = Math.max(40, (L.width / Math.max(1, cats.length)) * 0.92), maxCat = Math.max(1, ...cats.map((c) => c.length));
  const rotateCats = cats.length > 3 && maxCat * charW(catSz) > slot * 2.2;
  const catLines = rotateCats ? 1 : clamp(Math.ceil((maxCat * charW(catSz)) / slot), 1, 3);
  const catLabelH = rotateCats ? Math.min(maxCat * charW(catSz), base * 8) * 0.57 + catSz : catLines * catSz * 1.3;
  const allVals = rows.flatMap((r) => cols.map((c) => val(r, c.idx))).filter((v): v is number => v !== "-");
  const yLabW = Math.max(textW(afmt(Math.max(0, ...allVals.map(Math.abs))), base * 0.9), textW(afmt(st.vMax === "" ? 0 : +st.vMax), base * 0.9));
  const axisName = (txt: string, vertical: boolean, gap?: number): EOption =>
    txt
      ? vertical
        ? { name: txt, nameLocation: "middle", nameRotate: 90, nameGap: gap || yLabW + base * 1.3, nameTextStyle: { color: t.ink, fontFamily: font, fontSize: base * 0.95 } }
        : { name: txt, nameLocation: "middle", nameGap: gap || base * 2.3, nameTextStyle: { color: t.ink, fontFamily: font, fontSize: base * 0.95 } }
      : {};
  const numAxis = (vertical: boolean, title: string): EOption => ({
    type: "value", min: st.vMin === "" ? null : +st.vMin, max: st.vMax === "" ? null : +st.vMax, scale: false,
    splitLine: { show: !!st.grid, lineStyle: { color: t.grid, type: "dashed", width: 0.8 } }, axisLine: { show: false }, axisTick: { show: false },
    axisLabel: { color: t.muted, fontSize: base * 0.9, formatter: afmt, hideOverlap: true }, ...axisName(title, vertical),
  });
  const catAxis = (vertical: boolean, title: string, boundaryGap: boolean): EOption => ({
    type: "category", data: cats, boundaryGap,
    axisLine: { show: !["line", "area", "area-stacked"].includes(type), lineStyle: { color: t.axis } }, axisTick: { show: false },
    axisLabel: vertical
      ? { color: t.ink2, fontSize: base * 0.85, width: W * 0.24, overflow: "break", margin: base * 0.7 }
      : { color: t.ink2, fontSize: catSz, interval: 0, rotate: rotateCats ? 35 : 0, width: rotateCats ? base * 8 : slot, overflow: rotateCats ? "truncate" : "break", hideOverlap: true, margin: base * 0.7, lineHeight: catSz * 1.25 },
    ...axisName(title, vertical, vertical ? Math.min(W * 0.24, maxCat * charW(base * 0.85)) + base * 1.6 : base * 0.7 + catLabelH + base * 0.7),
  });
  const gridOf = (extraTop = 0, extraBottom = 0, extraRight = 0) => ({
    left: L.left + (st.yTitle ? base * 1.5 : 0), right: right + extraRight, top: L.top + extraTop, bottom: bottom + extraBottom, containLabel: true,
  });
  const msg = (text: string): EOption => ({ type: "text", left: "center", top: "middle", style: { text, fill: t.muted, font: `500 ${base}px ${font}` } });
  const scaleLegend = (lo: number, hi: number, ramp: string[]) => {
    const stops = ramp.map((c, i) => ({ offset: i / (ramp.length - 1), color: c }));
    const loT = fmt(lo), hiT = fmt(hi), tf = `500 ${base * 0.8}px ${font}`;
    if (st.legend === "right") {
      const bh = Math.min(L.height * 0.7, base * 12), bx = W - pad - legendW + base * 0.2, by = L.top + (L.height - bh) / 2;
      graphic.push({ type: "rect", shape: { x: bx, y: by, width: base * 0.75, height: bh }, style: { fill: { type: "linear", x: 0, y: 1, x2: 0, y2: 0, colorStops: stops } } });
      graphic.push({ type: "text", x: bx + base * 1.2, y: by, style: { text: hiT, fill: t.ink2, font: tf, verticalAlign: "top" } });
      graphic.push({ type: "text", x: bx + base * 1.2, y: by + bh, style: { text: loT, fill: t.ink2, font: tf, verticalAlign: "bottom" } });
    } else {
      const bw = Math.min(L.width * 0.4, base * 13), bh = base * 0.7, lw = loT.length * base * 0.5 + base * 0.5, hw = hiT.length * base * 0.5 + base * 0.5;
      const gx = tAlign ? (W - bw - lw - hw) / 2 : pad, gy = st.legend === "bottom" ? H - pad - (footer ? footH : 0) - base * 1.3 : legendTop + base * 0.25;
      graphic.push({ type: "text", x: gx, y: gy + bh / 2, style: { text: loT, fill: t.ink2, font: tf, verticalAlign: "middle" } });
      graphic.push({ type: "rect", shape: { x: gx + lw, y: gy, width: bw, height: bh }, style: { fill: { type: "linear", x: 0, y: 0, x2: 1, y2: 0, colorStops: stops } } });
      graphic.push({ type: "text", x: gx + lw + bw + base * 0.5, y: gy + bh / 2, style: { text: hiT, fill: t.ink2, font: tf, verticalAlign: "middle" } });
    }
  };

  if (["column", "column-stacked", "bar", "bar-stacked"].includes(type)) {
    const horiz = type.startsWith("bar"), stacked = type.endsWith("stacked");
    opt.tooltip.trigger = "axis";
    opt.tooltip.axisPointer = { type: "shadow", shadowStyle: { color: t.dark ? "rgba(255,255,255,.06)" : "rgba(0,52,107,.05)" } };
    opt.series = cols.map((c, i) => {
      const col = color(i), top = !stacked || i === cols.length - 1;
      return {
        type: "bar", name: c.name, data: rows.map((r) => val(r, c.idx)), stack: stacked ? "total" : undefined,
        barGap: "12%", barCategoryGap: st.gap + "%", barMaxWidth: horiz ? base * 3.2 : base * 6,
        itemStyle: { color: col, borderRadius: top ? (horiz ? [0, R, R, 0] : [R, R, 0, 0]) : 0, borderColor: stacked ? t.surface : col, borderWidth: stacked ? 1 : 0 },
        label: { show: !!st.labels, position: stacked ? "inside" : horiz ? "right" : "top", formatter: (p: any) => fmt(p.value), ...labelStyle, color: stacked ? onColor(col) : t.ink2, distance: base * 0.35 },
        labelLayout: { hideOverlap: true },
        emphasis: { focus: "series" },
      };
    });
    const barValW = maxValW(rows.flatMap((r) => cols.map((c) => val(r, c.idx))), labelStyle.fontSize);
    opt.grid = gridOf(st.labels && !horiz && !stacked ? base * 1.3 : 0, st.xTitle ? base * 1.6 : 0, st.labels && horiz && !stacked ? barValW : base * 0.4);
    if (horiz) { opt.xAxis = numAxis(false, st.xTitle); opt.yAxis = { ...catAxis(true, st.yTitle, true), inverse: true }; }
    else { opt.xAxis = catAxis(false, st.xTitle, true); opt.yAxis = numAxis(true, st.yTitle); }
  } else if (["line", "area", "area-stacked"].includes(type)) {
    const area = type !== "line", stacked = type === "area-stacked";
    opt.tooltip.trigger = "axis";
    opt.tooltip.axisPointer = { type: "line", lineStyle: { color: t.axis, type: "dashed" } };
    const bases: string[] = [];
    cols.forEach((c) => { const b = seriesBaseName(c.name); if (!bases.includes(b)) bases.push(b); });
    opt.series = cols.map((c) => {
      const col = color(bases.indexOf(seriesBaseName(c.name)));
      return {
        type: "line", name: c.name, data: rows.map((r) => val(r, c.idx)), stack: stacked ? "total" : undefined,
        smooth: st.smooth ? 0.35 : false, symbol: st.markers ? "circle" : "none", showSymbol: !!st.markers, symbolSize: clamp(base * 0.62, 7, 12),
        lineStyle: { width: clamp(base * 0.2, 2.5, 4.5), color: col, type: isDotted(c.name) ? "dotted" : "solid" },
        itemStyle: { color: col, borderColor: t.surface, borderWidth: 2 },
        areaStyle: area ? { color: col, opacity: stacked ? 0.82 : 0.13 } : undefined,
        label: { show: !!st.labels, position: "top", formatter: (p: any) => fmt(p.value), ...labelStyle },
        labelLayout: { hideOverlap: true },
        emphasis: { focus: "series" }, connectNulls: false,
      };
    });
    opt.grid = gridOf(st.labels ? base * 1.3 : 0, st.xTitle ? base * 1.6 : 0, st.labels ? maxValW(rows.map((r) => val(r, cols.length)), labelStyle.fontSize) / 2 : base * 0.5);
    opt.xAxis = catAxis(false, st.xTitle, false);
    opt.yAxis = numAxis(true, st.yTitle);
    if (type === "line") { // legend samples drawn as plain lines: solid for actuals, dotted for fitted/forecast series
      const SOLID = "path://M0,0H24V3H0Z", DOTS = "path://M0,0H3V3H0ZM7,0H10V3H7ZM14,0H17V3H14ZM21,0H24V3H21Z";
      Object.assign(legend, { itemWidth: base * 2.8, itemHeight: Math.max(4, base * 0.3), data: cols.map((c) => ({ name: c.name, icon: isDotted(c.name) ? DOTS : SOLID })) });
      legend.textStyle.fontSize = base * 0.95;
    }
  } else if (isPieLike) {
    const donut = type === "donut";
    const cx = L.left + L.width / 2, cy = L.top + L.height / 2;
    const longest = Math.max(4, ...cats.map((c) => c.length)), labelRoom = Math.min(L.width * 0.3, longest * charW(base * 0.85) + base * 2.5);
    const rad = Math.max(20, st.labels ? Math.min((L.height / 2) * 0.78, (L.width / 2 - labelRoom) * 0.95) : (Math.min(L.width, L.height) / 2) * 0.94);
    const data = rows.map((r, i) => ({ name: String(r[0] ?? ""), value: val(r, 1), itemStyle: { color: color(i) } })).filter((d) => d.value !== "-");
    opt.series = [{
      type: "pie", center: [cx, cy], radius: donut ? [(rad * st.hole) / 100, rad] : [0, rad], startAngle: 90,
      itemStyle: { borderColor: t.surface, borderWidth: 2, borderRadius: R }, avoidLabelOverlap: true, labelLayout: { hideOverlap: true },
      label: {
        show: !!st.labels, formatter: (p: any) => `{n|${p.name}}\n{v|${fmt(p.value)}}{p|  ${p.percent.toFixed(0)}%}`, lineHeight: base * 1.3, width: labelRoom, overflow: "break", minMargin: base * 0.4,
        rich: { n: { color: t.ink2, fontSize: base * 0.82, fontFamily: font }, v: { color: t.ink, fontSize: base * 0.95, fontWeight: 700, fontFamily: font }, p: { color: t.muted, fontSize: base * 0.8, fontFamily: font } },
      },
      labelLine: { show: !!st.labels, length: base * 0.8, length2: base * 0.8, lineStyle: { color: t.axis } }, data,
    }];
    if (donut && st.hole >= 40) {
      const total = data.reduce((a, d) => a + (d.value as number), 0);
      graphic.push({ type: "text", x: cx, y: cy - base * 0.35, style: { text: fmt(total), fill: t.ink, font: `700 ${clamp(((rad * st.hole) / 100) * 0.42, 12, base * 2.2)}px ${font}`, align: "center", verticalAlign: "middle" } });
      graphic.push({ type: "text", x: cx, y: cy + base * 1.0, style: { text: "Total", fill: t.muted, font: `500 ${base * 0.8}px ${font}`, align: "center", verticalAlign: "middle" } });
    }
  } else if (type === "scatter") {
    if (headers.length < 3) graphic.push(msg("Scatter needs two number columns: X in column 2, Y in column 3."));
    else {
      opt.series = cols.slice(1).map((c, i) => ({
        type: "scatter", name: c.name, symbolSize: clamp(base * 0.95, 8, 18),
        data: rows.map((r) => [numOrNull(r[1]), numOrNull(r[c.idx]), String(r[0] ?? "")]).filter((d) => d[0] !== null && d[1] !== null),
        itemStyle: { color: color(i), borderColor: t.surface, borderWidth: 1.5, opacity: 0.92 },
        label: { show: !!st.labels, position: "right", formatter: (p: any) => p.value[2], ...labelStyle, fontWeight: 500 },
        labelLayout: { hideOverlap: true },
        emphasis: { focus: "series" },
      }));
      opt.tooltip.formatter = (p: any) => `<b>${esc(p.value[2])}</b><br>${esc(headers[1])}: ${(+p.value[0]).toLocaleString("en-US")}<br>${esc(p.seriesName)}: ${fmt(p.value[1])}`;
      opt.grid = gridOf(0, st.xTitle ? base * 1.6 : 0, st.labels ? Math.min(W * 0.25, Math.max(...cats.map((c) => textW(c, labelStyle.fontSize))) + base) : base);
      opt.xAxis = { ...numAxis(false, st.xTitle || headers[1]), min: null, max: null, scale: true, axisLabel: { color: t.muted, fontSize: base * 0.8 }, axisLine: { show: true, lineStyle: { color: t.axis } }, splitLine: { show: !!st.grid, lineStyle: { color: t.grid } } };
      opt.yAxis = { ...numAxis(true, st.yTitle || (cols.length === 2 ? cols[1].name : "")), scale: true };
    }
  } else if (type === "pictogram") {
    const vals = rows.map((r) => val(r, 1)), nums = vals.filter((v): v is number => v !== "-");
    const max = Math.max(+st.max || 0, ...nums, 1);
    const icon = clamp((L.height / Math.max(1, rows.length)) * 0.62, 10, base * 2.4);
    opt.tooltip.valueFormatter = fmt;
    opt.series = [
      { type: "pictorialBar", name: cols[0]?.name || "Value", symbol: PERSON, symbolRepeat: "fixed", symbolMargin: "22%", symbolClip: true, symbolSize: [icon * 0.8, icon], symbolBoundingData: max, data: vals, itemStyle: { color: color(0) }, z: 10 },
      { type: "pictorialBar", name: "Full scale", symbol: PERSON, symbolRepeat: "fixed", symbolMargin: "22%", symbolSize: [icon * 0.8, icon], symbolBoundingData: max, data: vals, itemStyle: { color: t.track }, tooltip: { show: false }, animationDuration: 0,
        label: { show: !!st.labels, position: "right", offset: [base * 0.5, 0], formatter: (p: any) => fmt(p.value), ...labelStyle, color: t.ink, fontSize: base * 0.95, fontWeight: 700 } },
    ];
    opt.grid = gridOf(0, 0, st.labels ? maxValW(nums, base * 0.95) + base * 0.5 : base * 0.4);
    opt.xAxis = { type: "value", max, show: false };
    opt.yAxis = { type: "category", data: cats, inverse: true, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: t.ink2, fontSize: base * 0.88, margin: base, width: W * 0.26, overflow: "break" } };
  } else if (type === "progress-ring") {
    const n = Math.max(1, rows.length), portrait = L.width < L.height * 0.9;
    const nc = portrait ? Math.min(n, 2) : n <= 4 ? n : Math.ceil(n / 2), nr = Math.ceil(n / nc);
    const cw = L.width / nc, ch = L.height / nr;
    const nameH = base * 2.4, ringArea = Math.max(ch - nameH, ch * 0.5);
    const r = Math.max(14, Math.min(cw * 0.36, ringArea * 0.44)), ring = clamp(r * 0.2, 4, 26);
    const maxDetail = Math.max(1, ...rows.map((row) => { const v = val(row, 1); return fmt(v === "-" ? "" : v).length; }));
    const detailSz = clamp(Math.min(r * 0.36, (2 * (r - ring) * 0.82) / (maxDetail * 0.58)), 8, base * 2.2);
    const max = +st.max || 100;
    opt.series = rows.map((row, i) => {
      const col = color(i), v = val(row, 1);
      return {
        type: "gauge", center: [L.left + cw * ((i % nc) + 0.5), L.top + ch * Math.floor(i / nc) + ringArea / 2], radius: r,
        startAngle: 90, endAngle: -270, min: 0, max, pointer: { show: false },
        progress: { show: true, roundCap: R > 0, width: ring, itemStyle: { color: col } },
        axisLine: { roundCap: R > 0, lineStyle: { width: ring, color: [[1, t.track]] } },
        splitLine: { show: false }, axisTick: { show: false }, axisLabel: { show: false },
        title: { show: true, offsetCenter: [0, r + base * 1.15], color: t.ink2, fontSize: base * 0.85, fontFamily: font, width: cw * 0.9, overflow: "truncate", lineHeight: base * 1.1 },
        detail: { show: st.labels !== false, offsetCenter: [0, 0], formatter: () => fmt(v === "-" ? "" : v), color: t.ink, fontSize: detailSz, fontWeight: 700, fontFamily: font, valueAnimation: false },
        data: [{ value: v === "-" ? 0 : Math.min(v, max), name: String(row[0] ?? "") }],
      };
    });
  } else if (type === "progress-bar") {
    const max = +st.max || 100;
    opt.tooltip.valueFormatter = fmt;
    opt.series = [{
      type: "bar", name: cols[0]?.name || "Value", data: rows.map((r) => { const v = val(r, 1); return v === "-" ? "-" : Math.min(v, max); }),
      barWidth: clamp((L.height / Math.max(1, rows.length)) * 0.32, 6, base * 1.6), showBackground: true,
      backgroundStyle: { color: t.track, borderRadius: R ? 99 : 0 }, itemStyle: { color: color(0), borderRadius: R ? 99 : 0 },
      label: { show: !!st.labels, position: "right", formatter: (p: any) => fmt(rows[p.dataIndex][1]), ...labelStyle, color: t.ink, fontWeight: 700 },
    }];
    opt.grid = gridOf(0, 0, st.labels ? maxValW(rows.map((r) => val(r, 1)), labelStyle.fontSize) : base * 0.4);
    opt.xAxis = { type: "value", max, show: false };
    opt.yAxis = { type: "category", data: cats, inverse: true, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: t.ink2, fontSize: base * 0.88, margin: base, width: W * 0.28, overflow: "break" } };
  } else if (type === "heatmap") {
    const xs = cols.map((c) => c.name), vals: number[] = [];
    rows.forEach((r) => cols.forEach((c) => { const v = val(r, c.idx); if (v !== "-") vals.push(v); }));
    const lo = st.vMin === "" ? Math.min(...vals) : +st.vMin, hi = st.vMax === "" ? Math.max(...vals) : +st.vMax;
    const ramp = t.dark ? HEAT_DARK : HEAT_LIGHT;
    const data: EOption[] = [];
    rows.forEach((r, yi) => cols.forEach((c, xi) => {
      const v = val(r, c.idx);
      if (v === "-") return;
      const col = rampAt(ramp, hi === lo ? 1 : (v - lo) / (hi - lo));
      data.push({ value: [xi, yi, v], itemStyle: { color: col }, label: { color: onColor(col) } });
    }));
    legend.show = false;
    const cellW = (L.width * 0.72) / Math.max(1, xs.length), cellH = (L.height * 0.85) / Math.max(1, rows.length);
    const hmSz = Math.min(base * 0.82, cellH * 0.42, (cellW - 6) / (Math.max(1, ...vals.map((v) => fmt(v).length)) * 0.58));
    opt.tooltip.formatter = (p: any) => `<b>${esc(cats[p.value[1]])}</b> · ${esc(xs[p.value[0]])}<br>${fmt(p.value[2])}`;
    opt.series = [{
      type: "heatmap", name: S.title || "Value", data,
      itemStyle: { borderColor: t.surface, borderWidth: 2, borderRadius: Math.min(R, 8) },
      label: { show: !!st.labels && hmSz >= 7, formatter: (p: any) => fmt(p.value[2]), fontFamily: font, fontSize: hmSz, fontWeight: 600 },
      emphasis: { itemStyle: { borderColor: t.ink, borderWidth: 2 } },
    }];
    const hmLines = clamp(Math.ceil((Math.max(1, ...xs.map((x) => x.length)) * charW(catSz)) / Math.max(40, (L.width * 0.75) / Math.max(1, xs.length))), 1, 3);
    opt.grid = gridOf(0, st.xTitle ? base * 1.6 : 0, base * 0.4);
    opt.xAxis = {
      type: "category", data: xs, splitArea: { show: false }, axisLine: { show: false }, axisTick: { show: false },
      axisLabel: { color: t.ink2, fontSize: base * 0.85, interval: 0, width: Math.max(40, (L.width / Math.max(1, xs.length)) * 0.92), overflow: "break", margin: base * 0.6, lineHeight: catSz * 1.25 },
      ...axisName(st.xTitle, false, base * 0.6 + hmLines * catSz * 1.3 + base * 0.7),
    };
    opt.yAxis = {
      type: "category", data: cats, inverse: true, splitArea: { show: false }, axisLine: { show: false }, axisTick: { show: false },
      axisLabel: { color: t.ink2, fontSize: base * 0.85, width: W * 0.24, overflow: "break", margin: base * 0.6 }, ...axisName(st.yTitle, true),
    };
    if (legendOn && vals.length) scaleLegend(lo, hi, ramp);
  } else if (type === "geomap") {
    const geo = ctx.geo;
    if (!geo) graphic.push(msg(ctx.geoMessage || "Loading map…"));
    else {
      const seen = new Map<string, number>(), unmatched: string[] = [];
      rows.forEach((r) => {
        const label = String(r[0] ?? "").trim();
        if (!label) return;
        const v = val(r, 1), f = geoMatch(geo, label);
        if (!f) unmatched.push(label);
        else if (v !== "-") seen.set(f, v);
      });
      mapReport = { matched: seen.size, total: rows.filter((r) => String(r[0] ?? "").trim()).length, unmatched };
      const vals = [...seen.values()];
      const lo = st.vMin === "" ? Math.min(...vals) : +st.vMin, hi = st.vMax === "" ? Math.max(...vals) : +st.vMax;
      const ramp = t.dark ? HEAT_DARK : HEAT_LIGHT;
      const data = [...seen].map(([name, v]) => {
        const col = rampAt(ramp, hi === lo ? 1 : (v - lo) / (hi - lo));
        return { name, value: v, itemStyle: { areaColor: col }, label: { color: onColor(col) } };
      });
      const ratio = geo.ratio, size = ratio >= 1 ? Math.min(L.width, L.height * ratio) : Math.min(L.height, L.width / ratio);
      legend.show = false;
      opt.tooltip.formatter = (p: any) => `<b>${esc(p.name)}</b><br>${p.value === undefined || isNaN(p.value) ? "No data" : fmt(p.value)}`;
      opt.series = [{
        type: "map", map: geo.mapName, roam: false, selectedMode: false, showLegendSymbol: false, aspectScale: geo.asp,
        layoutCenter: [L.left + L.width / 2, L.top + L.height / 2], layoutSize: size,
        // regions keep a faint navy border when exported, never a white one
        itemStyle: { areaColor: t.track, borderColor: t.surface === TRANSPARENT ? "rgba(0,52,107,0.35)" : t.surface, borderWidth: clamp(base * 0.06, 0.6, 1.4) },
        emphasis: { itemStyle: { areaColor: t.dark ? "#ffffff" : "#445469" }, label: { show: true, color: t.dark ? "#1c366a" : "#ffffff", fontFamily: font, fontWeight: 700 } },
        label: { show: !!st.labels, formatter: (p: any) => (p.value === undefined || isNaN(p.value) ? "" : fmt(p.value)), fontSize: base * 0.72, fontFamily: font, fontWeight: 600 },
        labelLayout: { hideOverlap: true },
        data,
      }];
      if (legendOn && vals.length) scaleLegend(lo, hi, ramp);
    }
  } else if (type === "table") {
    const nC = headers.length, nR = rows.length + 1;
    const rh = Math.min(base * 2.5, L.height / nR), fs = clamp(Math.min(base * 0.92, rh * 0.44), 8, 22), px = fs * 0.8;
    const fw = L.width * (nC > 3 ? 0.34 : nC === 1 ? 1 : 0.46), ow = nC > 1 ? (L.width - fw) / (nC - 1) : 0;
    const colX = (c: number) => L.left + (c === 0 ? 0 : fw + ow * (c - 1)), colW = (c: number) => (c === 0 ? fw : ow);
    const head = color(0);
    graphic.push({ type: "rect", shape: { x: L.left, y: L.top, width: L.width, height: rh, r: [R, R, 0, 0] }, style: { fill: head } });
    headers.forEach((h, c) => graphic.push({
      type: "text", x: c === 0 ? colX(c) + px : colX(c) + colW(c) - px, y: L.top + rh / 2,
      style: { text: String(h ?? ""), fill: onColor(head), font: `700 ${fs}px ${font}`, align: c === 0 ? "left" : "right", verticalAlign: "middle", width: colW(c) - px * 2, overflow: "truncate" },
    }));
    rows.forEach((row, ri) => {
      const ry = L.top + rh * (ri + 1);
      if (ri % 2 === 1) graphic.push({ type: "rect", shape: { x: L.left, y: ry, width: L.width, height: rh }, style: { fill: t.stripe } });
      graphic.push({ type: "line", shape: { x1: L.left, y1: ry + rh, x2: L.left + L.width, y2: ry + rh }, style: { stroke: t.line, lineWidth: 1 } });
      headers.forEach((_, c) => graphic.push({
        type: "text", x: c === 0 ? colX(c) + px : colX(c) + colW(c) - px, y: ry + rh / 2,
        style: { text: c === 0 ? String(row[0] ?? "") : fmt(row[c]), fill: c === 0 ? t.ink : t.ink2, font: `${c === 0 ? 600 : 400} ${fs}px ${font}`, align: c === 0 ? "left" : "right", verticalAlign: "middle", width: colW(c) - px * 2, overflow: "truncate" },
      }));
    });
  }
  if (!rows.length) graphic.push(msg("Add rows in the Data tab to draw the chart."));
  return { option: opt, mapReport };
}
