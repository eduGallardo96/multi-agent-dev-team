import { eq, asc } from "drizzle-orm";
import { db } from "@/db";
import { runs, tasks, agentLogs } from "@/db/schema";
import { runOrchestrator, runDeveloper, runTester } from "./team";

type LogInput = {
  runId: number;
  taskId?: number | null;
  agentRole: "orchestrator" | "developer" | "tester" | "system";
  eventType: string;
  message: string;
  metadata?: Record<string, unknown>;
};

async function writeLog(input: LogInput) {
  await db.insert(agentLogs).values({
    runId: input.runId,
    taskId: input.taskId ?? null,
    agentRole: input.agentRole,
    eventType: input.eventType,
    message: input.message,
    metadata: input.metadata ?? null,
  });
}

export async function executeMultiAgentRun(
  userPrompt: string,
  maxRetriesPerTask = 3
): Promise<{ runId: number; status: "completed" | "max_retries_reached" }> {
  const [createdRun] = await db
    .insert(runs)
    .values({
      prompt: userPrompt,
      status: "running",
    })
    .returning();

  const runId = createdRun.id;

  await writeLog({
    runId,
    agentRole: "system",
    eventType: "run_started",
    message: "Ejecución iniciada. Solicitando plan al agente Orquestador.",
  });

  // 1. Orquestador: divide la petición en tareas
  await writeLog({
    runId,
    agentRole: "orchestrator",
    eventType: "planning_started",
    message: "Analizando petición y descomponiendo en tareas...",
  });

  const plan = await runOrchestrator(userPrompt);

  await db
    .update(runs)
    .set({ summary: plan.summary, updatedAt: new Date() })
    .where(eq(runs.id, runId));

  const insertedTasks = await db
    .insert(tasks)
    .values(
      plan.tasks.map((item, idx) => ({
        runId,
        orderIndex: idx + 1,
        title: item.title,
        description: item.description,
        status: "pending",
        attemptCount: 0,
        maxRetries: maxRetriesPerTask,
      }))
    )
    .returning();

  await writeLog({
    runId,
    agentRole: "orchestrator",
    eventType: "plan_created",
    message: `Plan creado con ${insertedTasks.length} tareas: ${plan.summary}`,
    metadata: { taskCount: insertedTasks.length },
  });

  // 2. Bucle por tarea: Develop -> Testing con reintentos
  const orderedTasks = [...insertedTasks].sort(
    (a, b) => a.orderIndex - b.orderIndex
  );

  let allPassed = true;

  for (const task of orderedTasks) {
    let currentTask = await db
      .select()
      .from(tasks)
      .where(eq(tasks.id, task.id))
      .then((rows) => rows[0]);

    let taskApproved = false;

    for (let attempt = 1; attempt <= currentTask.maxRetries; attempt++) {
      await db
        .update(tasks)
        .set({
          status: "in_progress",
          attemptCount: attempt,
          updatedAt: new Date(),
        })
        .where(eq(tasks.id, currentTask.id));

      await writeLog({
        runId,
        taskId: currentTask.id,
        agentRole: "developer",
        eventType: attempt === 1 ? "task_started" : "retry_started",
        message: `Intento ${attempt}/${currentTask.maxRetries} en tarea "${currentTask.title}".`,
      });

      const candidateOutput = await runDeveloper({
        runPrompt: userPrompt,
        taskTitle: currentTask.title,
        taskDescription: currentTask.description,
        attempt,
        previousOutput: currentTask.latestOutput,
        previousFeedback: currentTask.latestFeedback,
      });

      await db
        .update(tasks)
        .set({
          status: "reviewing",
          latestOutput: candidateOutput,
          updatedAt: new Date(),
        })
        .where(eq(tasks.id, currentTask.id));

      await writeLog({
        runId,
        taskId: currentTask.id,
        agentRole: "tester",
        eventType: "audit_started",
        message: `Auditando salida del intento ${attempt} para "${currentTask.title}".`,
      });

      const audit = await runTester({
        taskTitle: currentTask.title,
        taskDescription: currentTask.description,
        candidateOutput,
      });

      if (audit.passed) {
        await db
          .update(tasks)
          .set({
            status: "passed",
            latestFeedback: audit.feedback,
            updatedAt: new Date(),
          })
          .where(eq(tasks.id, currentTask.id));

        await writeLog({
          runId,
          taskId: currentTask.id,
          agentRole: "tester",
          eventType: "audit_passed",
          message: `Aprobada (${audit.score}/100): ${audit.feedback}`,
          metadata: { score: audit.score, attempt },
        });

        taskApproved = true;
        break;
      }

      // Rechazada: guardamos feedback y preparamos siguiente intento o fallo final
      const isLastAttempt = attempt === currentTask.maxRetries;

      await db
        .update(tasks)
        .set({
          status: isLastAttempt ? "failed" : "pending",
          latestFeedback: audit.feedback,
          updatedAt: new Date(),
        })
        .where(eq(tasks.id, currentTask.id));

      await writeLog({
        runId,
        taskId: currentTask.id,
        agentRole: "tester",
        eventType: isLastAttempt ? "task_failed" : "audit_failed",
        message: isLastAttempt
          ? `Rechazada tras ${attempt} intentos (${audit.score}/100): ${audit.feedback}`
          : `Rechazada en intento ${attempt} (${audit.score}/100). Enviando feedback a Develop: ${audit.feedback}`,
        metadata: {
          score: audit.score,
          attempt,
          issues: audit.issues,
        },
      });

      currentTask = {
        ...currentTask,
        attemptCount: attempt,
        latestOutput: candidateOutput,
        latestFeedback: audit.feedback,
      };
    }

    if (!taskApproved) {
      allPassed = false;
    }
  }

  // 3. Cierre del run
  const finalStatus: "completed" | "max_retries_reached" = allPassed
    ? "completed"
    : "max_retries_reached";

  await db
    .update(runs)
    .set({ status: finalStatus, updatedAt: new Date() })
    .where(eq(runs.id, runId));

  await writeLog({
    runId,
    agentRole: "system",
    eventType: "run_finished",
    message:
      finalStatus === "completed"
        ? "Todas las tareas superaron la auditoría de Testing."
        : "Ejecución finalizada con tareas pendientes de superar la auditoría tras agotar reintentos.",
  });

  return { runId, status: finalStatus };
}

export async function getRunDetails(runId: number) {
  const run = await db
    .select()
    .from(runs)
    .where(eq(runs.id, runId))
    .then((rows) => rows[0]);

  if (!run) return null;

  const runTasks = await db
    .select()
    .from(tasks)
    .where(eq(tasks.runId, runId))
    .orderBy(asc(tasks.orderIndex), asc(tasks.id));

  const logs = await db
    .select()
    .from(agentLogs)
    .where(eq(agentLogs.runId, runId))
    .orderBy(asc(agentLogs.id));

  return { run, tasks: runTasks, logs };
}