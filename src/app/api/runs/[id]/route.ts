import { NextResponse } from "next/server";
import { getRunDetails } from "@/agents/runner";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const runId = Number(id);

    if (!Number.isInteger(runId) || runId <= 0) {
      return NextResponse.json({ error: "ID de ejecución no válido" }, { status: 400 });
    }

    const details = await getRunDetails(runId);

    if (!details) {
      return NextResponse.json({ error: "Ejecución no encontrada" }, { status: 404 });
    }

    return NextResponse.json(details, { status: 200 });
  } catch (error) {
    console.error("Error en GET /api/runs/[id]:", error);
    return NextResponse.json(
      { error: "Error al consultar el estado de la ejecución" },
      { status: 500 }
    );
  }
}