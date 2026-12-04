import { lazy, Suspense } from 'react';
import PageHeader from '../components/PageHeader';

// The studio brings the chart and export libraries. They load when this page
// is opened, not when the shell fetches every page's code while the browser
// is idle (lib/routePrefetch), so they never slow another app.
const ChartStudio = lazy(() => import('../components/charts/ChartStudio'));

/** Data visualization: on-brand charts, exported to PNG, SVG, PDF and editable PowerPoint. */
export default function Charts() {
  return (
    <div className="charts-page">
      <PageHeader
        title="Data visualization"
        subtitle="Make a chart in the YUCG house style and export it as a picture or an editable PowerPoint chart. Your draft stays in this browser; save it as a file to keep or share it."
      />
      <Suspense fallback={<p className="app-page-loading" role="status">Opening the chart studio…</p>}>
        <ChartStudio />
      </Suspense>
    </div>
  );
}
