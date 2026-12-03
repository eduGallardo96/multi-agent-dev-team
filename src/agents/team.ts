import { generateText, Output } from "ai";
import { agentModel } from "./model";
import {
  orchestratorPlanSchema,
  testerAuditSchema,
  type OrchestratorPlan,
  type TesterAudit,
} from "./schemas";

export async function runOrchestrator(
  userPrompt: string
): Promise<OrchestratorPlan> {
  const { output } = await generateText({
    model: agentModel,
    output: Output.object({ schema: orchestratorPlanSchema }),
    temperature: 0.2,
    system: `Eres el agente Orquestador de un equipo de ingeniería de software.
Descompón la petición del usuario en tareas técnicas concretas, ordenadas y verificables (entre 1 y 6).
Cada tarea debe tener un título claro y una descripción accionable con criterios de aceptación.`,
    prompt: `Petición del usuario:\n${userPrompt}`,
  });

  return output;
}

export async function runDeveloper(params: {
  runPrompt: string;
  taskTitle: string;
  taskDescription: string;
  attempt: number;
  previousOutput?: string | null;
  previousFeedback?: string | null;
}): Promise<string> {
  const retryContext =
    params.attempt > 1 && params.previousFeedback
      ? `\n\nIntento previo (${params.attempt - 1}) rechazado por Testing.
Feedback obligatorio a corregir:
${params.previousFeedback}

Salida anterior:
${params.previousOutput ?? "(sin salida previa)"}`
      : "";

  const { text } = await generateText({
    model: agentModel,
    temperature: 0.4,
    system: `Eres el agente Develop (Ingeniero Senior Full Stack).
Implementa la tarea asignada con claridad, rigor técnico y sin relleno innecesario.
Entrega código, pasos técnicos o solución concreta y verificable según lo pedido.${retryContext}`,
    prompt: `Objetivo general: ${params.runPrompt}

Tarea actual (${params.taskTitle}):
${params.taskDescription}

Intento número: ${params.attempt}`,
  });

  return text;
}

export async function runTester(params: {
  taskTitle: string;
  taskDescription: string;
  candidateOutput: string;
}): Promise<TesterAudit> {
  const { output } = await generateText({
    model: agentModel,
    output: Output.object({ schema: testerAuditSchema }),
    temperature: 0.1,
    system: `Eres el agente Testing (QA / Auditor Técnico estricto).
Evalúa si la salida del agente Develop cumple la tarea y sus criterios de aceptación.
Marca passed=true solo si la solución es coherente, completa y no tiene fallos evidentes.
Si passed=false, detalla en 'feedback' y 'issues' exactamente qué debe corregirse en el siguiente intento.`,
    prompt: `Tarea: ${params.taskTitle}
Descripción y criterios: ${params.taskDescription}

Salida producida por Develop:
${params.candidateOutput}`,
  });

  return output;
}