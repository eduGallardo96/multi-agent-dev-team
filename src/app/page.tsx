"use client";

import { useEffect, useState } from "react";
import {
  Bot,
  CheckCircle2,
  Clock,
  Cpu,
  Play,
  RefreshCw,
  ShieldAlert,
  Wrench,
} from "lucide-react";

type RunRecord = {
  id: number;
  prompt: string;
  status: string;
  summary: string | null;
  createdAt: string;
  updatedAt: string;
};

type TaskRecord = {
  id: number;
  runId: number;
  orderIndex: number;
  title: string;
  description: string;
  status: string;
  attemptCount: number;
  maxRetries: number;
  latestOutput: string | null;
  latestFeedback: string | null;
};

type LogRecord = {
  id: number;
  runId: number;
  taskId: number | null;
  agentRole: "orchestrator" | "developer" | "tester" | "system";
  eventType: string;
  message: string;
  createdAt: string;
};

type RunDetailsResponse = {
  run: RunRecord;
  tasks: TaskRecord[];
  logs: LogRecord[];
};

const ROLE_STYLES: Record<
  LogRecord["agentRole"],
  { label: string; badgeClass: string }
> = {
  orchestrator: {
    label: "Orquestador",
    badgeClass: "bg-purple-100 text-purple-800 border-purple-200",
  },
  developer: {
    label: "Develop",
    badgeClass: "bg-blue-100 text-blue-800 border-blue-200",
  },
  tester: {
    label: "Testing",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
  },
  system: {
    label: "Sistema",
    badgeClass: "bg-zinc-100 text-zinc-800 border-zinc-200",
  },
};

export default function HomePage() {
  const [prompt, setPrompt] = useState(
    "Crea una función en TypeScript que valide un email con tests unitarios"
  );
  const [maxRetriesPerTask, setMaxRetriesPerTask] = useState(3);
  const [activeRunId, setActiveRunId] = useState<number | null>(null);
  const [details, setDetails] = useState<RunDetailsResponse | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function loadRunDetails(runId: number) {
    try {
      const res = await fetch(`/api/runs/${runId}`, { cache: "no-store" });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Error ${res.status} al cargar el run`);
      }
      const data: RunDetailsResponse = await res.json();
      setDetails(data);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Error consultando el estado"
      );
    }
  }

  async function handleStartRun(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          maxRetriesPerTask,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "No se pudo iniciar la ejecución");
      }

      setActiveRunId(data.runId);
      await loadRunDetails(data.runId);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Error iniciando el equipo de agentes"
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  useEffect(() => {
    if (!activeRunId) return;

    loadRunDetails(activeRunId);

    const interval = setInterval(() => {
      loadRunDetails(activeRunId);
    }, 2000);

    return () => clearInterval(interval);
  }, [activeRunId]);

  // Detiene el polling cuando el run ya terminó
  useEffect(() => {
    if (!details || !activeRunId) return;
    if (details.run.status !== "running") {
      // Una última lectura ya está hecha; no necesitamos mantener polling activo
    }
  }, [details, activeRunId]);

  const isRunning = isSubmitting || details?.run.status === "running";

  return (
    <main className="min-h-screen bg-zinc-50 text-zinc-900 p-6 md:p-10">
      <div className="max-w-6xl mx-auto space-y-8">
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-zinc-200 pb-6">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-zinc-600 mb-1">
              <Cpu className="w-4 h-4" />
              Multi-Agent Dev Team
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
              Orquestador · Develop · Testing
            </h1>
            <p className="text-sm text-zinc-600 mt-1">
              Planificación, implementación y auditoría en bucle persistidas en Neon.
            </p>
          </div>

          {details && (
            <div className="flex items-center gap-3 bg-white border border-zinc-200 rounded-lg px-4 py-2.5 text-sm">
              <span className="font-semibold">Run #{details.run.id}</span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-zinc-100 border border-zinc-200">
                {details.run.status}
              </span>
              <button
                type="button"
                onClick={() => loadRunDetails(details.run.id)}
                className="inline-flex items-center gap-1 text-zinc-700 hover:text-zinc-950"
                title="Actualizar ahora"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          )}
        </header>

        <section className="bg-white border border-zinc-200 rounded-xl p-5 shadow-xs">
          <form onSubmit={handleStartRun} className="space-y-4">
            <div>
              <label
                htmlFor="prompt-input"
                className="block text-sm font-medium text-zinc-800 mb-1.5"
              >
                Petición para el equipo de agentes
              </label>
              <textarea
                id="prompt-input"
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                required
                className="w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
                placeholder="Describe qué quieres construir, validar o resolver..."
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <label className="inline-flex items-center gap-2 text-sm text-zinc-700">
                <span>Máx. reintentos por tarea:</span>
                <select
                  value={maxRetriesPerTask}
                  onChange={(e) => setMaxRetriesPerTask(Number(e.target.value))}
                  disabled={isRunning}
                  className="rounded-md border border-zinc-300 px-2.5 py-1.5 text-sm bg-white"
                >
                  <option value={1}>1</option>
                  <option value={2}>2</option>
                  <option value={3}>3</option>
                  <option value={4}>4</option>
                  <option value={5}>5</option>
                </select>
              </label>

              <button
                type="submit"
                disabled={isRunning || prompt.trim().length < 5}
                className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 text-white px-4 py-2.5 text-sm font-medium hover:bg-zinc-800 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Play className="w-4 h-4" />
                {isRunning ? "Ejecutando equipo..." : "Lanzar ejecución"}
              </button>
            </div>

            {errorMsg && (
              <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-200 text-red-800 px-3.5 py-2.5 text-sm">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
          </form>
        </section>

        {details && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 space-y-4">
              <div className="bg-white border border-zinc-200 rounded-xl p-5">
                <h2 className="text-base font-semibold flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-zinc-700" />
                  Plan y tareas ({details.tasks.length})
                </h2>
                <p className="text-sm text-zinc-600 mt-1">
                  {details.run.summary ??
                    "El Orquestador está elaborando el resumen del plan..."}
                </p>
              </div>

              {details.tasks.length === 0 ? (
                <div className="bg-white border border-zinc-200 rounded-xl p-6 text-sm text-zinc-500 flex items-center gap-2">
                  <Clock className="w-4 h-4" />
                  Sin tareas creadas todavía.
                </div>
              ) : (
                <div className="space-y-3">
                  {details.tasks.map((task) => (
                    <article
                      key={task.id}
                      className="bg-white border border-zinc-200 rounded-xl p-5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <span className="text-xs font-semibold text-zinc-500">
                            TAREA #{task.orderIndex}
                          </span>
                          <h3 className="text-base font-semibold text-zinc-900">
                            {task.title}
                          </h3>
                        </div>

                        <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium bg-zinc-100 border border-zinc-200">
                          {task.status === "passed" && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                          )}
                          {task.status}
                        </span>
                      </div>

                      <p className="text-sm text-zinc-700">{task.description}</p>

                      <div className="text-xs text-zinc-500">
                        Intentos: {task.attemptCount} / {task.maxRetries}
                      </div>

                      {task.latestFeedback && (
                        <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-950">
                          <span className="font-semibold">
                            Último dictamen de Testing:{" "}
                          </span>
                          {task.latestFeedback}
                        </div>
                      )}

                      {task.latestOutput && (
                        <details className="rounded-lg bg-zinc-950 text-zinc-100 p-3 text-xs">
                          <summary className="cursor-pointer font-medium text-zinc-300 select-none">
                            Ver última salida producida por Develop
                          </summary>
                          <pre className="mt-2 whitespace-pre-wrap overflow-x-auto font-mono text-zinc-100">
                            {task.latestOutput}
                          </pre>
                        </details>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="lg:col-span-5 space-y-4">
              <div className="bg-white border border-zinc-200 rounded-xl p-5">
                <h2 className="text-base font-semibold flex items-center gap-2">
                  <Bot className="w-4 h-4 text-zinc-700" />
                  Actividad de agentes ({details.logs.length})
                </h2>
                <p className="text-sm text-zinc-600 mt-1">
                  Secuencia de eventos registrados en PostgreSQL.
                </p>
              </div>

              <div className="bg-white border border-zinc-200 rounded-xl p-4 max-h-[680px] overflow-y-auto space-y-3">
                {details.logs.length === 0 ? (
                  <p className="text-sm text-zinc-500">
                    Todavía no hay eventos registrados.
                  </p>
                ) : (
                  details.logs.map((log) => {
                    const roleMeta = ROLE_STYLES[log.agentRole] ?? ROLE_STYLES.system;
                    return (
                      <div
                        key={log.id}
                        className="border border-zinc-200 rounded-lg p-3 space-y-1.5 text-sm"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-block rounded-md border px-2 py-0.5 text-xs font-medium ${roleMeta.badgeClass}`}
                          >
                            {roleMeta.label}
                          </span>
                          <span className="text-[11px] font-mono text-zinc-500">
                            {log.eventType}
                          </span>
                        </div>
                        <p className="text-zinc-800 text-xs leading-relaxed">
                          {log.message}
                        </p>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}