import { z } from "zod";

// Define con Zod la forma exacta que deben tener las respuestas estructuradas de los agentes
export const orchestratorPlanSchema = z.object({
  summary: z.string().min(1),
  tasks: z
    .array(
      z.object({
        title: z.string().min(1),
        description: z.string().min(1),
      })
    )
    .min(1)
    .max(6),
});

export const testerAuditSchema = z.object({
  passed: z.boolean(),
  score: z.number().int().min(0).max(100),
  feedback: z.string().min(1),
  issues: z.array(z.string()),
});

export type OrchestratorPlan = z.infer<typeof orchestratorPlanSchema>;
export type TesterAudit = z.infer<typeof testerAuditSchema>;