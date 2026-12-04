/* Image and file exports (browser only). Exports are drawn off-screen with `exporting: true`,
   so a white chart comes out with a transparent background and no white outlines. */
import * as echarts from "echarts";
import { buildOption } from "./engine";
import { chartTheme, fileName } from "./format";
import type { GeoEntry } from "./maps";
import type { ChartState } from "./types";

function offscreen(s: ChartState, geo: GeoEntry | null, renderer: "canvas" | "svg") {
  const { w, h } = s.size, div = document.createElement("div");
  div.style.cssText = `position:fixed;left:-100000px;top:0;width:${w}px;height:${h}px`;
  document.body.appendChild(div);
  const c = echarts.init(div, null, { renderer, width: w, height: h });
  c.setOption(buildOption(s, { exporting: true, geo }).option);
  return { c, done() { c.dispose(); div.remove(); } };
}

export function pngDataUrl(s: ChartState, geo: GeoEntry | null, scale = 3) {
  const o = offscreen(s, geo, "canvas");
  const u = o.c.getDataURL({ type: "png", pixelRatio: scale, backgroundColor: chartTheme(s, true).bg });
  o.done();
  return u;
}

export function svgString(s: ChartState, geo: GeoEntry | null) {
  const o = offscreen(s, geo, "svg");
  const svg = o.c.renderToSVGString();
  o.done();
  // Lato comes from Google Fonts, so the SVG renders the same wherever it is opened.
  return svg.replace(/<svg([^>]*)>/, `<svg$1><style>@import url('https://fonts.googleapis.com/css2?family=Lato:wght@400;700&amp;display=swap');</style>`);
}

export function dataUrlToBlob(u: string) {
  const [m, b] = u.split(",");
  const mime = m.match(/:(.*?);/)![1];
  const bin = atob(b), a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return new Blob([a], { type: mime });
}

/* PNG with DPI metadata (pHYs), so PowerPoint places it at the chart's true size:
   a 960 × 540 chart lands exactly slide-wide on a 16:9 slide. */
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(b: Uint8Array) {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
export function withDpi(dataUrl: string, dpi: number) {
  try {
    const bin = atob(dataUrl.split(",")[1]), src = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) src[i] = bin.charCodeAt(i);
    const ppm = Math.round(dpi / 0.0254), chunk = new Uint8Array(21), dv = new DataView(chunk.buffer);
    dv.setUint32(0, 9); chunk.set([0x70, 0x48, 0x59, 0x73], 4); dv.setUint32(8, ppm); dv.setUint32(12, ppm); chunk[16] = 1;
    dv.setUint32(17, crc32(chunk.subarray(4, 17)));
    const out = new Uint8Array(src.length + 21);
    out.set(src.subarray(0, 33)); out.set(chunk, 33); out.set(src.subarray(33), 54);
    let s = "";
    for (let i = 0; i < out.length; i += 0x8000) s += String.fromCharCode.apply(null, Array.from(out.subarray(i, i + 0x8000)));
    return "data:image/png;base64," + btoa(s);
  } catch {
    return dataUrl;
  }
}

/** PNG sized for slides: 72 dpi per scale step. */
export const slidePng = (s: ChartState, geo: GeoEntry | null, scale: number) => withDpi(pngDataUrl(s, geo, scale), 72 * scale);

export async function pdfBlob(s: ChartState, geo: GeoEntry | null) {
  const { jsPDF } = await import("jspdf");
  const { w, h } = s.size;
  const doc = new jsPDF({ orientation: w >= h ? "landscape" : "portrait", unit: "pt", format: [w * 0.75, h * 0.75] });
  doc.addImage(pngDataUrl(s, geo, 4), "PNG", 0, 0, w * 0.75, h * 0.75, undefined, "FAST");
  doc.setProperties({ title: s.title || "YUCG chart", creator: "YUCG Data Visualization" });
  return doc.output("blob");
}

/** Saves a file through the browser's normal download. */
export function download(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const chartFileName = fileName;
