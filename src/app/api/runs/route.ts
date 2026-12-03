import { NextResponse } from "next/server";
import { z } from "zod";
import { executeMultiAgentRun } from "@/agents/runner";

export const maxDuration = 60;

const createRunSchema = z.object({
  prompt: z.string().trim().min(5, "Escribe una petición de al menos 5 caracteres").max(2000),
  maxRetriesPerTask: z.number().int().min(1).max(5).optional().default(3),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createRunSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos de entrada no válidos", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await executeMultiAgentRun(
      parsed.data.prompt,
      parsed.data.maxRetriesPerTask
    );

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error("Error en POST /api/runs:", error);
    return NextResponse.json(
      { error: "Error interno ejecutando el equipo multi-agente" },
      { status: 500 }
    );
  }
}