# Multi-Agent Dev Team (Orchestrator · Develop · Testing)

Sistema web de ingeniería agéntica desplegado en arquitectura serverless que coordina tres agentes autónomos para descomponer requisitos técnicos, generar implementaciones y auditar resultados en un bucle iterativo con persistencia de estado en PostgreSQL.

**Demo en vivo:** [https://TU-PROYECTO.vercel.app](https://TU-PROYECTO.vercel.app)

---

## Arquitectura del Sistema

A diferencia de un flujo lineal de chat, el sistema implementa un patrón **Orchestrator-Workers + Reflection Loop** respaldado por una máquina de estados persistente:

```text
[Usuario] ──POST /api/runs──▶ [Orquestador] (Plan estructurado vía Zod)
                                    │
                                    ▼
                        ┌──▶ [Agent Develop] (Genera solución / código)
                        │           │
                        │           ▼
                        │    [Agent Testing] (Auditoría + score + issues)
                        │           │
               Rechazado│           ├── Aprobado (passed: true) ──▶ [Task: passed]
          (+ feedback)  └───────────┘
```


## Roles y responsabilidades

1. **Orquestador** (runOrchestrator): analiza el prompt inicial y lo descompone en subtareas ordenadas (1..6) con criterios de aceptación verificables mediante salidas estructuradas (Output.object + Zod).

2. **Develop** (runDeveloper): actúa como ingeniero senior generando la solución técnica de cada tarea. Si una iteración previa fue rechazada, recibe tanto su salida anterior como el dictamen de auditoría para corregir los fallos detectados.

3. **Testing** (runTester): actúa como auditor QA con baja temperatura (0.1), evaluando la salida frente a los criterios de la tarea y devolviendo un contrato tipado (passed, score, feedback, issues).


## Stack Tecnológico

- **Frontend & API Serverless:** Next.js (App Router), React, TypeScript, Tailwind CSS, Lucide Icons.

- **Orquestación de IA y Contratos:** Vercel AI SDK (ai, @ai-sdk/google), Google Gemini (gemini-3.5-flash-lite), Zod.

- **Base de Datos y ORM:** PostgreSQL serverless en Neon, Drizzle ORM (drizzle-orm, drizzle-kit).

- **Despliegue:** Vercel (Serverless Functions con maxDuration = 60s).


## Estructura del Proyecto

```text
src/
├── agents/
│   ├── model.ts       # Configuración centralizada del proveedor y modelo LLM
│   ├── schemas.ts     # Contratos Zod (OrchestratorPlan, TesterAudit)
│   ├── team.ts        # Lógica pura y system prompts de los 3 agentes
│   └── runner.ts      # Motor de ejecución, bucle de reintentos y persistencia
├── app/
│   ├── api/runs/
│   │   ├── route.ts        # POST: validación de entrada y ejecución del flujo
│   │   └── [id]/route.ts   # GET: consulta de run, tareas y logs en tiempo real
│   └── page.tsx       # Dashboard interactivo con polling de estado y trazas
└── db/
    ├── index.ts       # Cliente Drizzle conectado a Neon PostgreSQL
    └── schema.ts      # Definición de tablas: runs, tasks y agent_logs
```

## Ejecución en Local

1. Clonar el repositorio e instalar dependencias:
```Bash
git clone [https://github.com/eduGallardo96/multi-agent-dev-team.git](https://github.com/eduGallardo96/multi-agent-dev-team.git)
cd multi-agent-dev-team
npm install
```

2. Configurar variables de entorno en .env.local:
```text
DATABASE_URL="postgresql://usuario:password@host.neon.tech/neondb?sslmode=require"
GOOGLE_GENERATIVE_AI_API_KEY="tu_api_key_de_google_ai_studio"
```

3. Sincronizar el esquema con PostgreSQL y arrancar el servidor de desarrollo:
```Bash
npx drizzle-kit push
npm run dev
```