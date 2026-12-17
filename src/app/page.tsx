import { loadAvailabilityDataset } from "@/lib/data/load-availability";
import { computeDataQuality } from "@/lib/analytics/kpis";
import { METRIC_DISCLAIMER, METRIC_NAME, TIME_ZONE } from "@/lib/constants";

export default function Home() {
  const { dataset, stats } = loadAvailabilityDataset();
  const quality = computeDataQuality(dataset.points, stats);

  return (
    <main className="mx-auto max-w-4xl p-8">
      <h1 className="text-2xl font-semibold text-slate-900">Rappi Availability Intelligence</h1>
      <p className="mt-2 text-sm text-slate-600">
        Base técnica inicial (Fase 1): carga/validación del CSV y funciones de analítica determinística.
      </p>

      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-medium">Dataset</h2>
        <dl className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
          <div><dt className="text-slate-500">Métrica</dt><dd className="font-mono">{METRIC_NAME}</dd></div>
          <div><dt className="text-slate-500">Zona horaria</dt><dd>{TIME_ZONE} (GMT-5)</dd></div>
          <div><dt className="text-slate-500">Filas válidas</dt><dd>{quality.totalRows}</dd></div>
          <div><dt className="text-slate-500">Filas inválidas</dt><dd>{quality.invalidRows}</dd></div>
          <div><dt className="text-slate-500">Duplicados de timestamp</dt><dd>{quality.duplicateTimestamps}</dd></div>
          <div><dt className="text-slate-500">Valores negativos</dt><dd>{quality.negativeValues}</dd></div>
          <div><dt className="text-slate-500">Primer timestamp</dt><dd className="font-mono">{quality.firstTimestamp}</dd></div>
          <div><dt className="text-slate-500">Último timestamp</dt><dd className="font-mono">{quality.lastTimestamp}</dd></div>
          <div><dt className="text-slate-500">Valor mínimo observado</dt><dd>{quality.minValue}</dd></div>
          <div><dt className="text-slate-500">Valor máximo observado</dt><dd>{quality.maxValue}</dd></div>
          <div><dt className="text-slate-500">Promedio</dt><dd>{quality.avgValue.toFixed(2)}</dd></div>
          <div><dt className="text-slate-500">Mediana</dt><dd>{quality.medianValue}</dd></div>
          <div><dt className="text-slate-500">Gaps (&gt; 60s, sin observaciones)</dt><dd>{quality.gapCount}</dd></div>
        </dl>
      </section>

      <p className="mt-4 text-xs leading-5 text-slate-500">{METRIC_DISCLAIMER}</p>
    </main>
  );
}
