/* Data table helpers: file import, paste, transpose. */
import { parseNum } from "./format";
import type { ChartData } from "./types";

/** A matrix (first row = headers) → chart data. Max 13 columns and 300 rows. */
export function matrixToData(m: unknown[][]): ChartData {
  m = m.filter((r) => r && r.some((c) => String(c ?? "").trim() !== ""));
  if (!m.length) return { headers: ["Label", "Value"], rows: [] };
  const w = Math.min(13, Math.max(...m.map((r) => r.length)));
  const headers = Array.from({ length: w }, (_, c) => String(m[0][c] ?? (c ? `Series ${c}` : "Label")).trim());
  const rows = m.slice(1, 301).map((r) => headers.map((_, c) => (c === 0 ? String(r[c] ?? "").trim() : parseNum(r[c] ?? ""))));
  return { headers, rows };
}

/** The largest file read into the browser's memory. A chart holds at most 300 rows, so a real table is far smaller. */
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

/**
 * Reads a .csv / .tsv / .txt file in the browser. Throws "excel" for a workbook (members paste
 * from Excel instead), "too-large" past MAX_IMPORT_BYTES and "empty" when the file holds no rows.
 */
export async function importFile(f: File): Promise<ChartData> {
  if (/\.(xlsx|xlsm|xls)$/i.test(f.name)) throw new Error("excel");
  if (f.size > MAX_IMPORT_BYTES) throw new Error("too-large");
  const Papa = (await import("papaparse")).default;
  const m = Papa.parse<unknown[]>(await f.text(), { skipEmptyLines: true }).data;
  const d = matrixToData(m);
  if (!d.rows.length) throw new Error("empty");
  return d;
}

export function transpose(d: ChartData): ChartData {
  const m = [d.headers, ...d.rows];
  const T = m[0].map((_, c) => m.map((r) => r[c] ?? ""));
  return matrixToData(T);
}

/** Pastes a tab/newline block (from Excel or Sheets) into the table at row r0 (−1 = header row), column c0. */
export function pasteBlock(d: ChartData, text: string, r0: number, c0: number): { data: ChartData; rows: number; cols: number } {
  const data: ChartData = JSON.parse(JSON.stringify(d));
  const m = text.replace(/\r/g, "").replace(/\n+$/, "").split("\n").map((l) => l.split("\t"));
  m.forEach((line, dr) => line.forEach((cell, dc) => {
    const r = r0 + dr, c = c0 + dc;
    while (data.headers.length <= c) { data.headers.push(`Series ${data.headers.length}`); data.rows.forEach((rw) => rw.push(null)); }
    if (r === -1) { data.headers[c] = cell.trim(); return; }
    while (data.rows.length <= r) data.rows.push(data.headers.map((_, k) => (k === 0 ? "" : null)));
    data.rows[r][c] = c === 0 ? cell.trim() : parseNum(cell);
  }));
  return { data, rows: m.length, cols: m[0].length };
}

/** Colour overrides are keyed by series index; shift them when a column is deleted. */
export function remapColors(colors: Record<string, string>, removedCol: number) {
  const o: Record<string, string> = {};
  Object.entries(colors).forEach(([k, v]) => {
    const n = +k, ci = n + 1;
    if (ci === removedCol) return;
    o[ci > removedCol ? n - 1 : n] = v;
  });
  return o;
}
