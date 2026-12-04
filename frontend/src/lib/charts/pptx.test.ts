import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { deckBuffer } from "./pptx";
import { fresh, TEMPLATES } from "./templates";

/** Opens the deck and its embedded workbook the way PowerPoint and Excel would see them. */
async function unpack(buffer: ArrayBuffer) {
  const zip = await JSZip.loadAsync(buffer);
  // PptxGenJS numbers charts across every deck made in one session, so the second export holds chart2.xml.
  const chartName = Object.keys(zip.files).find((n) => /^ppt\/charts\/chart\d+\.xml$/.test(n))!;
  const chart = await zip.file(chartName)!.async("string");
  const slideRels = await zip.file("ppt/slides/_rels/slide1.xml.rels")!.async("string");
  expect(slideRels).toContain(`Target="/${chartName}"`); // the slide points at the chart the deck holds
  const xlsxName = Object.keys(zip.files).find((n) => /^ppt\/embeddings\/.+\.xlsx$/.test(n))!;
  const xlsx = await JSZip.loadAsync(await zip.file(xlsxName)!.async("arraybuffer"));
  const sheet = await xlsx.file("xl/worksheets/sheet1.xml")!.async("string");
  const types = await xlsx.file("[Content_Types].xml")!.async("string");
  return { zip, chart, xlsx, sheet, types };
}

describe("PowerPoint export", () => {
  it("writes a native chart whose Edit Data workbook is clean and linked", async () => {
    const { buffer, editable } = await deckBuffer(fresh(TEMPLATES[1].s), null); // Market Sizing: grouped columns
    expect(editable).toBe(true);
    const { chart, xlsx, sheet, types } = await unpack(buffer);
    expect(chart).toContain("<c:barChart>");
    expect(chart).toContain("c:externalData");
    expect(Object.keys(xlsx.files).some((n) => n.startsWith("xl/tables/"))).toBe(false);
    expect(types).not.toContain("/xl/tables/");
    expect(sheet).not.toMatch(/<v><\/v>/);
    expect(sheet).not.toContain("tableParts");
    expect(chart).toContain('val="00346B"'.replace("val=", "val=")); // YUCG text navy
    expect(chart).toMatch(/latin typeface="Lato"/);
  });

  it("puts solid and dotted (fitted) series in two line layers of one chart", async () => {
    const { buffer } = await deckBuffer(fresh(TEMPLATES[0].s), null); // Actual vs. Fitted
    const { chart } = await unpack(buffer);
    expect(chart.match(/<c:lineChart>/g)).toHaveLength(2);
    expect(chart).toContain('<a:prstDash val="sysDot"/>');
  });
});
