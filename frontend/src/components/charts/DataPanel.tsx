import { useRef, useState } from "react";
import { importFile, pasteBlock, remapColors, transpose } from "../../lib/charts/data";
import { numOrNull, parseNum } from "../../lib/charts/format";
import type { FeatureCollection, MapReport } from "../../lib/charts/maps";
import type { ChartType, MapRegion } from "../../lib/charts/types";
import type { ChartHistory } from "./useChartHistory";

interface Props {
  h: ChartHistory;
  say: (m: string) => void;
  mapReport: MapReport | null;
  customGeo: FeatureCollection | null;
  loadCustomGeo: (json: unknown, name: string) => FeatureCollection;
}

const NOTES: Partial<Record<ChartType, string>> = {
  pie: "Pie uses the first value column; each row is a slice.",
  donut: "Donut uses the first value column; each row is a slice.",
  scatter: "Column 2 is X. Each further column is plotted as Y against it.",
  pictogram: "Uses the first value column. Set the full scale in Design → Numbers.",
  "progress-ring": "Uses the first value column; each row becomes a ring. Set what counts as full in Design → Numbers.",
  "progress-bar": "Uses the first value column; each row becomes a bar.",
  table: "Every column is shown as entered, formatted with Design → Numbers.",
  heatmap: "Rows run down the side and columns across the top. Each cell is shaded by its value.",
};

const REGIONS: [MapRegion, string][] = [
  ["canada", "Canada (provinces and territories)"],
  ["usa", "United States (states)"],
  ["europe", "Europe (countries)"],
  ["world", "World (countries)"],
  ["custom", "My own map (GeoJSON upload)"],
];

export function DataPanel({ h, say, mapReport, customGeo, loadCustomGeo }: Props) {
  const S = h.state;
  const { headers, rows } = S.data;
  // The grid's inputs are uncontrolled (so typing "1." isn't rewritten to "1"); bump this to redraw them.
  const [gridKey, setGridKey] = useState(0);
  const redraw = () => setGridKey((k) => k + 1);
  const [over, setOver] = useState(false);
  const [geoNote, setGeoNote] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const geoInput = useRef<HTMLInputElement>(null);
  const gridEl = useRef<HTMLDivElement>(null);

  const structural = (fn: Parameters<ChartHistory["update"]>[0]) => { h.update(fn); redraw(); };

  const onImport = async (f: File) => {
    try {
      const d = await importFile(f);
      structural((s) => { s.data = d; s.style.colors = {}; if (!s.title) s.title = f.name.replace(/\.[^.]+$/, ""); });
      say(`Imported ${d.rows.length} rows from ${f.name}`);
    } catch (err) {
      const why = (err as Error).message;
      say(why === "excel" ? "Excel files can't be opened here. Copy the cells in Excel and paste them into the table, or save the sheet as CSV."
        : why === "too-large" ? `${f.name} is larger than 5 MB. Paste the cells you need into the table instead.`
        : `Couldn't read ${f.name}. Use a .csv file with labels in the first row.`);
    }
  };
  const onGeo = async (f: File) => {
    try {
      const fc = loadCustomGeo(JSON.parse(await f.text()), f.name);
      setGeoNote(`Using ${f.name}: ${fc.features.length} areas, e.g. ${fc.features.slice(0, 3).map((x) => x.properties?.name).join(", ")}. Type these names in column 1 of the table.`);
    } catch (err) {
      say((err as Error).message === "topojson"
        ? "That is a TopoJSON file. Convert it to GeoJSON (for example at mapshaper.org) and upload again."
        : `Couldn't read ${f.name}. Upload a GeoJSON file with polygon areas.`);
    }
  };

  const onCell = (r: number, c: number, value: string) => {
    h.update((s) => {
      if (r === -1) s.data.headers[c] = value;
      else if (c === 0) s.data.rows[r][0] = value;
      else s.data.rows[r][c] = parseNum(value);
    }, "soon");
  };
  const onPaste = (e: React.ClipboardEvent<HTMLInputElement>, r: number, c: number) => {
    const text = e.clipboardData.getData("text");
    if (!/[\t\n]/.test(text.trim())) return;
    e.preventDefault();
    const res = pasteBlock(h.get().data, text, r, c);
    structural((s) => { s.data = res.data; });
    say(`Pasted ${res.rows} × ${res.cols} cells`);
  };
  const onEnter = (e: React.KeyboardEvent<HTMLInputElement>, r: number, c: number) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const n = gridEl.current?.querySelector<HTMLInputElement>(`input[data-r="${r + (e.shiftKey ? -1 : 1)}"][data-c="${c}"]`);
    if (n) { n.focus(); n.select(); }
  };
  const addRow = () => {
    structural((s) => { s.data.rows.push(s.data.headers.map((_, k) => (k === 0 ? `Item ${s.data.rows.length + 1}` : null))); });
    setTimeout(() => {
      const last = gridEl.current?.querySelector<HTMLInputElement>(`input[data-r="${rows.length}"][data-c="0"]`);
      last?.focus(); last?.select();
    }, 0);
  };

  const note = S.type === "geomap"
    ? "Column 1 holds place names, column 2 the values. " + (mapReport
      ? `Matched ${mapReport.matched} of ${mapReport.total} rows to the map.` + (mapReport.unmatched.length
        ? ` Not found: ${mapReport.unmatched.slice(0, 8).join(", ")}${mapReport.unmatched.length > 8 ? "…" : ""}. Check the spelling or use the full name.` : "")
      : "")
    : NOTES[S.type] || "Each value column becomes a series.";
  const k = `${h.revision}-${gridKey}`;

  return (
    <>
      {S.type === "geomap" && (
        <div className="sec">
          <h2>Map region</h2>
          <div className="field">
            <label htmlFor="f-region">Region</label>
            <select className="sel" id="f-region" value={S.map.region} onChange={(e) => h.update((s) => { s.map.region = e.target.value as MapRegion; })}>
              {REGIONS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
            </select>
          </div>
          <div className="dtools">
            <button className="btn" onClick={() => geoInput.current?.click()}>Upload GeoJSON</button>
            <input ref={geoInput} type="file" accept=".json,.geojson,application/geo+json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onGeo(f); }} />
          </div>
          <p className="hint">{geoNote || (S.map.region === "custom" && customGeo
            ? `Using your map: ${customGeo.features.length} areas. Type their names in column 1 of the table.`
            : "For a city, district or other area, upload a GeoJSON file of its boundaries. Free ones are at geojson.io and the click_that_hood collection on GitHub.")}</p>
        </div>
      )}
      <div className="sec">
        <h2>Data table</h2>
        <div
          className={"drop" + (over ? " over" : "")}
          onDragEnter={(e) => { e.preventDefault(); setOver(true); }}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={(e) => { e.preventDefault(); setOver(false); }}
          onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) onImport(f); }}
        >
          Drop a CSV file here, or{" "}
          <button className="btn primary" style={{ marginLeft: 4 }} onClick={() => fileInput.current?.click()}>Upload file</button>
          <input ref={fileInput} type="file" accept=".csv,.tsv,.txt" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onImport(f); }} />
        </div>
        <p className="hint">Paste a range from Excel or Google Sheets into any cell and it fills from there. First column holds labels; every other column is a series.</p>
        <div className="dtools">
          <button className="btn" onClick={addRow}>+ Row</button>
          <button className="btn" onClick={() => structural((s) => { s.data.headers.push(`Series ${s.data.headers.length}`); s.data.rows.forEach((r) => r.push(null)); })}>+ Column</button>
          <button className="btn" title="Sort rows by the first series, largest first" onClick={() => {
            structural((s) => { s.data.rows.sort((a, b) => (numOrNull(b[1]) ?? -Infinity) - (numOrNull(a[1]) ?? -Infinity)); });
            say("Sorted by " + (headers[1] || "first series"));
          }}>Sort ↓</button>
          <button className="btn" title="Swap rows and columns" onClick={() => structural((s) => { s.data = transpose(s.data); s.style.colors = {}; })}>Swap rows/columns</button>
          <button className="btn" onClick={() => { structural((s) => { s.data = { headers: ["Label", "Value"], rows: [["", null]] }; }); say("Table cleared. Undo restores it."); }}>Clear</button>
        </div>
        <div className="gridwrap" ref={gridEl}>
          <table className="datagrid">
            <thead>
              <tr>
                <th className="rn" />
                {headers.map((v, c) => (
                  <th key={`${k}-h${c}`}>
                    <div className="hcell">
                      <input data-r={-1} data-c={c} defaultValue={v} aria-label={`Column ${c + 1} name`} className={c ? "num" : undefined}
                        onChange={(e) => onCell(-1, c, e.target.value)} onPaste={(e) => onPaste(e, -1, c)} onKeyDown={(e) => onEnter(e, -1, c)} />
                      {c > 0 && (
                        <button className="x" title="Delete column" aria-label={`Delete column ${v}`} onClick={() => structural((s) => {
                          s.data.headers.splice(c, 1); s.data.rows.forEach((r) => r.splice(c, 1)); s.style.colors = remapColors(s.style.colors, c);
                        })}>×</button>
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, r) => (
                <tr key={`${k}-r${r}`}>
                  <td className="rn"><button className="x" title="Delete row" aria-label={`Delete row ${r + 1}`} onClick={() => structural((s) => { s.data.rows.splice(r, 1); })}>×</button></td>
                  {headers.map((_, c) => (
                    <td key={c}>
                      <input data-r={r} data-c={c} defaultValue={row[c] == null ? "" : String(row[c])} className={c ? "num" : undefined} inputMode={c ? "decimal" : undefined}
                        aria-label={`Row ${r + 1} column ${c + 1}`}
                        onChange={(e) => onCell(r, c, e.target.value)} onPaste={(e) => onPaste(e, r, c)} onKeyDown={(e) => onEnter(e, r, c)} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="hint">{note}</p>
      </div>
    </>
  );
}
