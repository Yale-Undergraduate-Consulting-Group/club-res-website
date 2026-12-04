/* One chart state with undo/redo and a draft saved in the browser. The studio renders on the client only,
   so the saved draft is read straight into the initial state. */
import { useCallback, useRef, useState } from "react";
import { DEFAULT_STYLE, enforceHouseStyle, fresh, TEMPLATES } from "../../lib/charts/templates";
import type { ChartState } from "../../lib/charts/types";

const DRAFT_KEY = "yucg-chart-draft";
const MAX_HISTORY = 150;

function loadDraft(): ChartState {
  try {
    const d = localStorage.getItem(DRAFT_KEY);
    if (d) {
      const p = JSON.parse(d);
      if (p && p.data && p.style) {
        const s = fresh({});
        Object.assign(s, p);
        s.style = { ...DEFAULT_STYLE, ...p.style };
        return enforceHouseStyle(s);
      }
    }
  } catch {
    /* storage blocked or draft unreadable: start from the first template */
  }
  return fresh(TEMPLATES[0].s);
}

function persist(s: ChartState) {
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify(s)); } catch { /* storage blocked */ }
}

export type CommitMode = "now" | "soon" | "none";

export function useChartHistory() {
  const [state, setState] = useState<ChartState>(loadDraft);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  /** Bumped when the state is replaced wholesale (undo, open, template), so uncontrolled inputs re-read it. */
  const [revision, setRevision] = useState(0);
  const hist = useRef<string[] | null>(null);
  const pos = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const current = useRef(state);

  // Seeded with the chart as it loaded, before any edit. Seeding it on first use, after the
  // edit had already been applied, left the first change with nothing to undo back to.
  if (hist.current === null) hist.current = [JSON.stringify(state)];
  const history = () => hist.current!;
  const syncFlags = useCallback(() => {
    setCanUndo(pos.current > 0);
    setCanRedo(pos.current < history().length - 1);
  }, []);

  /** The latest state, for event handlers that run between renders. */
  const get = useCallback(() => current.current, []);

  const commit = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    const hs = history();
    const j = JSON.stringify(current.current);
    if (j === hs[pos.current]) return;
    const next = hs.slice(0, pos.current + 1);
    next.push(j);
    if (next.length > MAX_HISTORY) next.shift();
    hist.current = next;
    pos.current = next.length - 1;
    persist(current.current);
    syncFlags();
  }, [syncFlags]);

  /** Edit the chart. "soon" groups fast typing into one undo step; "none" waits for an explicit commit (dragging). */
  const update = useCallback((fn: (draft: ChartState) => void, mode: CommitMode = "now") => {
    const next: ChartState = structuredClone(current.current);
    fn(next);
    current.current = next;
    setState(next);
    if (mode === "now") commit();
    else if (mode === "soon") {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(commit, 450);
    }
  }, [commit]);

  /** Replace the whole chart (template, open file, conversion). */
  const replace = useCallback((next: ChartState) => {
    current.current = next;
    setState(next);
    setRevision((r) => r + 1);
    commit();
  }, [commit]);

  const jump = useCallback((to: number) => {
    pos.current = to;
    const s = JSON.parse(history()[to]) as ChartState;
    current.current = s;
    setState(s);
    setRevision((r) => r + 1);
    persist(s);
    syncFlags();
  }, [syncFlags]);
  const undo = useCallback(() => { commit(); if (pos.current > 0) jump(pos.current - 1); }, [commit, jump]);
  const redo = useCallback(() => { if (pos.current < history().length - 1) jump(pos.current + 1); }, [jump]);

  return { state, update, replace, commit, undo, redo, canUndo, canRedo, revision, get };
}

export type ChartHistory = ReturnType<typeof useChartHistory>;
