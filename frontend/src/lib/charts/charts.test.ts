import { describe, expect, it } from "vitest";
import { importFile, matrixToData, MAX_IMPORT_BYTES, pasteBlock, remapColors, transpose } from "./data";
import { buildOption } from "./engine";
import { makeFmt, parseNum } from "./format";
import { excelFormat } from "./pptx";
import { DEFAULT_STYLE, fresh, stateFromFile, TEMPLATES } from "./templates";
import { TYPES } from "./tokens";

const typeIds = TYPES.map((t) => t[0]);

describe("chart engine", () => {
  it("builds every template × chart type × size × setting in Lato with no logo", () => {
    const errs: string[] = [];
    let n = 0;
    for (const tp of TEMPLATES) for (const ty of typeIds) for (const [w, h] of [[960, 540], [540, 960], [400, 300]])
      for (const labels of [true, false]) for (const legend of ["top", "right", "bottom", "none"] as const) for (const yTitle of ["", "Arrivals (Millions)"]) {
        const s = fresh(tp.s);
        Object.assign(s, { type: ty, size: { w, h } });
        Object.assign(s.style, { labels, legend, xTitle: "X", yTitle, mark: true, font: "Times New Roman" });
        n++;
        try {
          const o = buildOption(s).option;
          if (o.graphic.some((g: { type: string }) => g.type === "image")) errs.push(`${tp.name}/${ty}: logo drawn`);
          if (!/Lato/.test(o.textStyle.fontFamily)) errs.push(`${tp.name}/${ty}: font ${o.textStyle.fontFamily}`);
        } catch (e) {
          errs.push(`${tp.name}/${ty}: ${e}`);
        }
      }
    expect(n).toBe(TEMPLATES.length * typeIds.length * 3 * 2 * 4 * 2);
    expect(errs).toEqual([]);
  });

  it("is white on screen and transparent on export", () => {
    const s = fresh(TEMPLATES[0].s);
    expect(buildOption(s).option.backgroundColor).toBe("#ffffff");
    expect(buildOption(s, { exporting: true }).option.backgroundColor).toBe("rgba(0,0,0,0)");
  });

  it("draws no white outlines in transparent exports", () => {
    const whites = new Set<string>();
    for (const tp of TEMPLATES) for (const ty of typeIds) {
      const s = fresh(tp.s);
      s.type = ty;
      if (/"borderColor":"#ffffff"/.test(JSON.stringify(buildOption(s, { exporting: true }).option))) whites.add(ty);
    }
    expect([...whites]).toEqual([]);
  });

  it("keeps all chart text YUCG navy on light backgrounds", () => {
    const o = buildOption(fresh(TEMPLATES[1].s)).option;
    const texts = o.graphic.filter((g: { type: string }) => g.type === "text").map((g: { style: { fill: string } }) => g.style.fill);
    expect(new Set(texts)).toEqual(new Set(["#00346b"]));
  });

  it("draws fitted series dotted in their actual series' colour", () => {
    const o = buildOption(fresh(TEMPLATES[0].s)).option;
    const [canA, canF, usaA, usaF] = o.series;
    expect([canA.lineStyle.type, canF.lineStyle.type]).toEqual(["solid", "dotted"]);
    expect(canF.lineStyle.color).toBe(canA.lineStyle.color);
    expect(usaF.lineStyle.color).toBe(usaA.lineStyle.color);
    expect(usaA.lineStyle.color).not.toBe(canA.lineStyle.color);
  });

  it("is deterministic", () => {
    const s = fresh(TEMPLATES[3].s);
    expect(JSON.stringify(buildOption(s).option)).toBe(JSON.stringify(buildOption(structuredClone(s)).option));
  });
});

describe("data and formatting", () => {
  it("parses numbers the way people type them", () => {
    expect(["1,250", "$4.2", "59%", "(12)", "", "abc"].map(parseNum)).toEqual([1250, 4.2, 59, -12, null, null]);
  });
  it("formats numbers with prefix, suffix and compact units", () => {
    expect(makeFmt({ ...DEFAULT_STYLE, prefix: "$", suffix: "B", decimals: 1 })(4.25)).toBe("$4.3B");
    expect(makeFmt({ ...DEFAULT_STYLE, compact: true })(12500)).toBe("12.5K");
    expect(makeFmt({ ...DEFAULT_STYLE, decimals: 0 })(-3)).toBe("−3");
  });
  it("builds Excel number formats for PowerPoint", () => {
    expect(excelFormat({ ...DEFAULT_STYLE, prefix: "$", suffix: "B", decimals: 1 })).toBe('"$"#,##0.0"B"');
    expect(excelFormat({ ...DEFAULT_STYLE, suffix: "%" })).toBe('#,##0"%"');
  });
  it("reads a matrix, pastes blocks and transposes", () => {
    const d = matrixToData([["Year", "A", "B"], ["2024", "1", "2"], ["2025", "3", ""]]);
    expect(d).toEqual({ headers: ["Year", "A", "B"], rows: [["2024", 1, 2], ["2025", 3, null]] });
    const p = pasteBlock(d, "9\t8\t7\n6\t5\t4", 1, 1);
    expect(p.data.headers).toHaveLength(4);
    expect(p.data.rows[1]).toEqual(["2025", 9, 8, 7]);
    expect(transpose(d).headers).toEqual(["Year", "2024", "2025"]);
  });
  it("shifts colour overrides when a column is deleted", () => {
    expect(remapColors({ 0: "#a", 1: "#b", 2: "#c" }, 2)).toEqual({ 0: "#a", 1: "#c" });
  });
  it("imports a CSV file and refuses what it cannot read", async () => {
    const csv = new File(['Year,Revenue\n2024,"1,250"\n2025,3\n'], "sales.csv", { type: "text/csv" });
    expect(await importFile(csv)).toEqual({ headers: ["Year", "Revenue"], rows: [["2024", 1250], ["2025", 3]] });
    await expect(importFile(new File(["x"], "model.xlsx"))).rejects.toThrow("excel");
    await expect(importFile(new File(["Year,Revenue\n"], "headers-only.csv"))).rejects.toThrow("empty");
    const big = new File(["a,b\n1,2\n"], "big.csv");
    Object.defineProperty(big, "size", { value: MAX_IMPORT_BYTES + 1 });
    await expect(importFile(big)).rejects.toThrow("too-large");
  });
  it("opens saved files and enforces the house style", () => {
    const s = stateFromFile({ app: "YUCG Data Visualization", version: 1, chart: { ...fresh(TEMPLATES[1].s), style: { ...DEFAULT_STYLE, font: "Comic Sans", mark: true } } });
    expect(s?.style.font).toBe("Lato");
    expect(s?.style.mark).toBe(false);
    expect(stateFromFile({ nope: true })).toBeNull();
  });
});
