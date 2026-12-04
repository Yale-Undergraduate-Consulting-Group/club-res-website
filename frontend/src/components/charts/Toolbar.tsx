import { useRef } from "react";
import { dataUrlToBlob, download, pdfBlob, pngDataUrl, slidePng, svgString } from "../../lib/charts/export";
import { fileName } from "../../lib/charts/format";
import type { GeoEntry } from "../../lib/charts/maps";
import { pptxBlob } from "../../lib/charts/pptx";
import { stateFromFile } from "../../lib/charts/templates";
import type { StudioModal } from "./ChartStudio";
import type { ChartHistory } from "./useChartHistory";

interface Props {
  h: ChartHistory;
  geo: GeoEntry | null;
  say: (m: string) => void;
  setModal: (m: StudioModal | null) => void;
}

export function Toolbar({ h, geo, say, setModal }: Props) {
  const openInput = useRef<HTMLInputElement>(null);
  const S = h.state;

  const save = () => {
    const file = { app: "YUCG Data Visualization", version: 1, chart: S };
    download(fileName(S, "json"), new Blob([JSON.stringify(file, null, 2)], { type: "application/json" }));
  };
  const open = async (f: File) => {
    try {
      const s = stateFromFile(JSON.parse(await f.text()));
      if (!s) throw new Error("not a chart");
      h.replace(s);
      say(`Opened ${f.name}`);
    } catch {
      say(`${f.name} isn't a YUCG chart file. Save one with the Save button first.`);
    }
  };

  const exportPptx = async () => {
    try {
      const { blob, editable } = await pptxBlob(S, geo);
      download(fileName(S, "pptx"), blob);
      say(editable ? "Editable PowerPoint chart: right-click it in PowerPoint and choose Edit Data to change the numbers." : "This chart type has no PowerPoint equivalent, so it is placed as a picture.");
    } catch {
      say("The PowerPoint export failed. Use Download PNG and insert it with Insert › Pictures.");
    }
  };
  const copyImage = async () => {
    const url = pngDataUrl(S, geo, 2);
    try {
      if (!navigator.clipboard?.write || !window.ClipboardItem) throw new Error("unsupported");
      await navigator.clipboard.write([new ClipboardItem({ "image/png": Promise.resolve(dataUrlToBlob(url)) })]);
      say("Copied. In PowerPoint press Ctrl+V (Windows) or ⌘V (Mac).");
    } catch {
      setModal({
        title: "Put this chart in PowerPoint",
        body: (
          <>
            <p className="hint">This browser blocks copying images to your clipboard. Use one of these instead.</p>
            <div className="mrow" style={{ justifyContent: "flex-start" }}>
              <button className="btn primary" onClick={exportPptx}>Download PowerPoint slide (.pptx)</button>
              <button className="btn" onClick={exportPng}>Download PNG</button>
            </div>
            <p className="hint"><b>Or copy the picture below:</b> right-click it and choose <b>Copy image</b>, then paste into PowerPoint. On a Mac you can also drag it straight onto a slide.</p>
            <img src={url} alt={S.title || "Chart"} draggable />
          </>
        ),
      });
    }
  };
  const exportPng = () => download(fileName(S, "png"), dataUrlToBlob(slidePng(S, geo, 3)));
  const exportSvg = () => download(fileName(S, "svg"), new Blob([svgString(S, geo)], { type: "image/svg+xml" }));
  const exportPdf = async () => {
    try { download(fileName(S, "pdf"), await pdfBlob(S, geo)); } catch { say("PDF export failed. Try PNG or SVG."); }
  };

  return (
    <div className="top">
      <div className="tb">
        <button className="tbtn" onClick={h.undo} disabled={!h.canUndo} title="Undo (Ctrl/⌘+Z)">Undo</button>
        <button className="tbtn" onClick={h.redo} disabled={!h.canRedo} title="Redo (Ctrl/⌘+Shift+Z)">Redo</button>
        <span className="sep" />
        <button className="tbtn" onClick={() => openInput.current?.click()} title="Open a saved chart file">Open</button>
        <button className="tbtn" onClick={save} title="Save this chart as an editable file">Save</button>
        <input ref={openInput} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) open(f); }} />
        <span className="sep" />
        <button className="tbtn" onClick={copyImage} title="Copy the chart, then paste into PowerPoint with Ctrl/⌘+V">Copy image</button>
        <button className="tbtn" onClick={exportPptx} title="Download a slide with this chart as a real, editable PowerPoint chart">PowerPoint (editable)</button>
        <button className="tbtn" onClick={exportSvg}>SVG</button>
        <button className="tbtn" onClick={exportPdf}>PDF</button>
        <button className="tbtn solid" onClick={exportPng}>Download PNG</button>
      </div>
    </div>
  );
}
