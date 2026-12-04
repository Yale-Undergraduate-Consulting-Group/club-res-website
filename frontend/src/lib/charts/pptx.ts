/*
 * PowerPoint export (browser only). Chart types PowerPoint has natively become a real, editable PowerPoint chart
 * (data in its embedded spreadsheet: right-click > Edit Data), styled in the YUCG house style.
 * Other types (heat map, map, pictogram, progress, table) go in as a transparent picture.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- PptxGenJS option objects */
import JSZip from "jszip";
import { MODEL_SERIES, seriesBaseName } from "./tokens";
import { chartTheme, clamp, colorAt, numOrNull } from "./format";
import { pngDataUrl } from "./export";
import type { GeoEntry } from "./maps";
import type { ChartState, ChartStyle, ChartType } from "./types";

const NATIVE: Partial<Record<ChartType, string>> = {
  line: "line", area: "area", "area-stacked": "area", column: "bar", "column-stacked": "bar", bar: "bar", "bar-stacked": "bar",
  pie: "pie", donut: "doughnut", scatter: "scatter",
};
const PPTX_MIME = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
const TXT = "00346B";
const SW = 13.333, SH = 7.5;

/** Excel number format from the chart's prefix / suffix / decimals, e.g. "$"#,##0.0"B". */
export function excelFormat(st: ChartStyle) {
  const q = (t: string) => (t ? '"' + String(t).replace(/"/g, "") + '"' : "");
  const d = clamp(+st.decimals || 0, 0, 4);
  return q(st.prefix) + "#,##0" + (d ? "." + "0".repeat(d) : "") + q(st.suffix);
}

const canBeNative = (s: ChartState) => !!NATIVE[s.type] && s.style.background !== "navy" && s.style.background !== "mist" && s.data.rows.length > 0;

function addSlideFrame(s: ChartState, slide: any) {
  const M = 0.5;
  if (s.subtitle) slide.addText(s.subtitle, { x: M, y: 0.35, w: SW - 2 * M, h: 0.5, fontFace: "Lato", fontSize: 14, color: TXT, align: "center", valign: "top", fit: "shrink" });
  if (s.source) slide.addText(s.source, { x: M, y: SH - 0.55, w: SW - 2 * M, h: 0.3, fontFace: "Lato", fontSize: 9, color: TXT });
}

function nativeChart(s: ChartState, pptx: any, slide: any) {
  const type = s.type, kind = NATIVE[type]!, st = s.style;
  const { headers, rows } = s.data;
  const t = chartTheme(s, false);
  const cats = rows.map((r) => String(r[0] ?? ""));
  const names = headers.slice(1).map((h, i) => String(h || `Series ${i + 1}`));
  // colours: same rules as the studio, incl. fitted/forecast series sharing their actual series' colour
  const bases: string[] = [];
  names.forEach((n) => { const b = seriesBaseName(n); if (!bases.includes(b)) bases.push(b); });
  const hex = (c: string) => String(c).replace("#", "").toUpperCase().slice(0, 6);
  let data: any[], colors: string[], dashes: string[] = [];
  if (kind === "pie" || kind === "doughnut") {
    data = [{ name: names[0] || "Value", labels: cats, values: rows.map((r) => numOrNull(r[1]) ?? 0) }];
    colors = cats.map((_, i) => hex(colorAt(s, i, t)));
  } else if (kind === "scatter") {
    data = [{ name: headers[1] || "X", values: rows.map((r) => numOrNull(r[1]) ?? 0) }, ...names.slice(1).map((n, i) => ({ name: n, values: rows.map((r) => numOrNull(r[i + 2])) }))];
    colors = names.slice(1).map((_, i) => hex(colorAt(s, i, t)));
  } else {
    data = names.map((n, i) => ({ name: n, labels: cats, values: rows.map((r) => numOrNull(r[i + 1])) }));
    colors = names.map((n) => hex(colorAt(s, bases.indexOf(seriesBaseName(n)), t)));
    dashes = names.map((n) => (MODEL_SERIES.test(n) || (st.dotted && st.dotted[n]) ? "sysDot" : "solid"));
  }
  const top = s.subtitle ? 0.85 : 0.35, bottom = 0.75;
  const fmt = excelFormat(st);
  const opts: any = {
    x: 0.5, y: top, w: SW - 1, h: SH - top - bottom,
    chartColors: colors, chartColorsOpacity: 100,
    plotArea: { fill: { color: "FFFFFF", transparency: 100 } }, // transparent, like the studio's exports
    showTitle: !!s.title, title: s.title, titleFontFace: "Lato", titleFontSize: 18, titleColor: TXT, titleBold: true,
    showLegend: st.legend !== "none", legendPos: ({ top: "t", bottom: "b", right: "r" } as Record<string, string>)[st.legend] || "t", legendFontFace: "Lato", legendFontSize: 12, legendColor: TXT,
    catAxisLabelFontFace: "Lato", catAxisLabelFontSize: 11, catAxisLabelColor: TXT,
    valAxisLabelFontFace: "Lato", valAxisLabelFontSize: 11, valAxisLabelColor: TXT, valAxisLabelFormatCode: fmt,
    valAxisLineShow: false, catAxisLineShow: kind === "bar", catAxisLineColor: TXT,
    valGridLine: st.grid ? { color: TXT, style: "dash", size: 0.5 } : { style: "none" }, catGridLine: { style: "none" },
    showValue: !!st.labels, dataLabelFontFace: "Lato", dataLabelFontSize: 10, dataLabelColor: TXT, dataLabelFormatCode: fmt,
  };
  if (st.vMin !== "") opts.valAxisMinVal = +st.vMin;
  if (st.vMax !== "") opts.valAxisMaxVal = +st.vMax;
  if (st.yTitle) Object.assign(opts, { showValAxisTitle: true, valAxisTitle: st.yTitle, valAxisTitleFontFace: "Lato", valAxisTitleFontSize: 12, valAxisTitleColor: TXT });
  if (st.xTitle) Object.assign(opts, { showCatAxisTitle: true, catAxisTitle: st.xTitle, catAxisTitleFontFace: "Lato", catAxisTitleFontSize: 12, catAxisTitleColor: TXT });
  if (kind === "bar") Object.assign(opts, { barDir: type.startsWith("bar") ? "bar" : "col", barGrouping: type.endsWith("stacked") ? "stacked" : "clustered", barGapWidthPct: Math.round(+st.gap * 2.5) || 80, catAxisOrientation: type.startsWith("bar") ? "maxMin" : "minMax" });
  if (kind === "line") Object.assign(opts, { lineSize: 2.25, lineDataSymbol: st.markers ? "circle" : "none", lineDataSymbolSize: 6, lineSmooth: !!st.smooth });
  if (kind === "area") Object.assign(opts, { barGrouping: type === "area-stacked" ? "stacked" : "standard", chartColorsOpacity: type === "area-stacked" ? 85 : 30 });
  if (kind === "pie" || kind === "doughnut") Object.assign(opts, { showPercent: !!st.labels, showValue: false, holeSize: kind === "doughnut" ? st.hole : undefined, dataBorder: { pt: 0.5, color: "FFFFFF" } });
  if (kind === "scatter") Object.assign(opts, { lineSize: 0, lineDataSymbol: "circle", lineDataSymbolSize: 8 });
  if (kind === "line" && dashes.includes("sysDot") && dashes.includes("solid")) {
    // PowerPoint charts take one line style per chart layer, so solid and dotted (fitted / forecast) series
    // become two line layers of ONE chart on the same axes: still a single editable chart.
    const layer = (dash: string) => {
      const ix = dashes.map((d, i) => (d === dash ? i : -1)).filter((i) => i >= 0);
      return { type: pptx.ChartType.line, data: ix.map((i) => data[i]), options: { chartColors: ix.map((i) => colors[i]), lineDash: dash, lineSize: 2.25, lineDataSymbol: st.markers ? "circle" : "none", lineDataSymbolSize: 6, lineSmooth: !!st.smooth } };
    };
    slide.addChart([layer("solid"), layer("sysDot")], opts);
    return;
  }
  if (kind === "line") opts.lineDash = dashes[0] || "solid";
  slide.addChart(pptx.ChartType[kind], data, opts);
}

/*
 * PptxGenJS 3.12 writes a broken table into each chart's embedded workbook (a stray apostrophe in its range,
 * a header that doesn't match, empty number cells). Excel then "repairs" the workbook when you click Edit Data and
 * edits go into an unlinked copy, so the chart never changes. Remove the table (the chart reads the cells directly)
 * and the empty cells, so Edit Data opens the real, linked data. Checked in Excel: the repaired workbook opens cleanly.
 */
export async function repairPptx(buf: ArrayBuffer): Promise<ArrayBuffer> {
  const zip = await JSZip.loadAsync(buf);
  for (const name of Object.keys(zip.files).filter((n) => /^ppt\/embeddings\/.+\.xlsx$/.test(n))) {
    const x = await JSZip.loadAsync(await zip.file(name)!.async("arraybuffer"));
    Object.keys(x.files).filter((n) => n.startsWith("xl/tables/") || /^xl\/worksheets\/_rels\//.test(n)).forEach((n) => x.remove(n));
    const ct = await x.file("[Content_Types].xml")!.async("string");
    x.file("[Content_Types].xml", ct.replace(/<Override PartName="\/xl\/tables\/[^>]*\/>/g, ""));
    for (const sh of Object.keys(x.files).filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n))) {
      const t = await x.file(sh)!.async("string");
      x.file(sh, t.replace(/<c r="[A-Z]+\d+"[^>]*><v><\/v><\/c>/g, "").replace(/<tableParts[^>]*\/>|<tableParts[\s\S]*?<\/tableParts>/g, ""));
    }
    const ss = x.file("xl/sharedStrings.xml");
    if (ss) x.file("xl/sharedStrings.xml", (await ss.async("string")).replace('<si><t xml:space="preserve"></t></si>', "<si><t>Category</t></si>"));
    zip.file(name, await x.generateAsync({ type: "arraybuffer", compression: "DEFLATE" }));
  }
  return zip.generateAsync({ type: "arraybuffer", compression: "DEFLATE" });
}
const asBlob = (buf: ArrayBuffer) => new Blob([buf], { type: PPTX_MIME });

async function newDeck(title: string) {
  const { default: PptxGenJS } = await import("pptxgenjs");
  const pptx: any = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.title = title || "YUCG chart";
  pptx.company = "YUCG";
  pptx.theme = { headFontFace: "Lato", bodyFontFace: "Lato" };
  return pptx;
}

/** A one-slide deck: a native editable chart when PowerPoint has the type, otherwise a transparent picture. */
export async function pptxBlob(s: ChartState, geo: GeoEntry | null): Promise<{ blob: Blob; editable: boolean }> {
  const { buffer, editable } = await deckBuffer(s, geo);
  return { blob: asBlob(buffer), editable };
}

/** The deck as bytes (also used by the tests, which run without a browser). */
export async function deckBuffer(s: ChartState, geo: GeoEntry | null): Promise<{ buffer: ArrayBuffer; editable: boolean }> {
  const pptx = await newDeck(s.title);
  const slide = pptx.addSlide();
  let editable = false;
  if (canBeNative(s)) {
    try { nativeChart(s, pptx, slide); addSlideFrame(s, slide); editable = true; } catch { editable = false; }
  }
  if (!editable) {
    const { w, h } = s.size, r = w / h;
    const bg = ({ mist: "ECECEC", navy: "1C366A" } as Record<string, string>)[s.style.background];
    if (bg) slide.background = { color: bg };
    let iw: number, ih: number;
    if (Math.abs(r - SW / SH) < 0.02) { iw = SW; ih = SH; }
    else {
      const m = 0.35, aw = SW - 2 * m, ah = SH - 2 * m;
      if (r > aw / ah) { iw = aw; ih = aw / r; } else { ih = ah; iw = ah * r; }
    }
    slide.addImage({ data: pngDataUrl(s, geo, 3).replace(/^data:/, ""), x: (SW - iw) / 2, y: (SH - ih) / 2, w: iw, h: ih, altText: [s.title, s.subtitle].filter(Boolean).join(" – ") || "YUCG chart" });
  }
  return { buffer: await repairPptx(await pptx.write({ outputType: "arraybuffer" })), editable };
}
