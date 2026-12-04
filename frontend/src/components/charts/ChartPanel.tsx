import { fresh, TEMPLATES } from "../../lib/charts/templates";
import { TYPES } from "../../lib/charts/tokens";
import type { ChartHistory } from "./useChartHistory";

interface Props {
  h: ChartHistory;
  say: (m: string) => void;
}

export function ChartPanel({ h, say }: Props) {
  const loadTemplate = (i: number) => {
    const s = fresh(TEMPLATES[i].s);
    s.size = h.get().size;
    s.style.background = h.get().style.background;
    h.replace(s);
    say(`Loaded “${TEMPLATES[i].name}” with example data`);
  };

  return (
    <>
      <div className="sec">
        <h2>Chart type</h2>
        <div className="types">
          {TYPES.map(([id, name, svg]) => (
            <button key={id} className="type" aria-pressed={h.state.type === id} onClick={() => h.update((d) => { d.type = id; })}>
              {/* The icon markup is a constant in lib/charts/tokens.ts, never member input. */}
              <svg viewBox="0 0 40 28" fill="currentColor" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="sec">
        <h2>Start from a template</h2>
        <p className="hint">Each template loads example data you can overwrite.</p>
        <div className="tpls">
          {TEMPLATES.map((tp, i) => (
            <button key={tp.name} className="tpl" onClick={() => loadTemplate(i)}><b>{tp.name}</b><span>{tp.note}</span></button>
          ))}
        </div>
      </div>
    </>
  );
}
