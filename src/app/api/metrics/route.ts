import { NextResponse } from "next/server";
import { loadAvailabilityDataset } from "@/lib/data/load-availability";
import { buildDashboardResponse, getDatasetDateBounds } from "@/lib/analytics/dashboard";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { dataset, stats } = loadAvailabilityDataset();
    const bounds = getDatasetDateBounds(dataset.points);

    const from = searchParams.get("from") ?? bounds.minDate;
    const to = searchParams.get("to") ?? bounds.maxDate;

    // Validate the calendar date as well as its wire format (Date.parse normalizes some invalid days).
    const isCalendarDate = (value: string) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
      const parsed = new Date(`${value}T00:00:00.000Z`);
      return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
    };
    if (!isCalendarDate(from) || !isCalendarDate(to)) {
      return NextResponse.json(
        { error: "Formato de fecha inválido. Usa YYYY-MM-DD." },
        { status: 400 },
      );
    }
    if (from > to) {
      return NextResponse.json(
        { error: "La fecha inicial debe ser menor o igual a la fecha final." },
        { status: 400 },
      );
    }
    if (to < bounds.minDate || from > bounds.maxDate) {
      return NextResponse.json(
        { error: `El rango seleccionado está fuera del periodo disponible (${bounds.minDate} a ${bounds.maxDate}).` },
        { status: 400 },
      );
    }

    const data = buildDashboardResponse(dataset.points, from, to, stats);
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error interno al calcular métricas";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
