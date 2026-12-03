import { google } from "@ai-sdk/google";

// Centraliza qué proveedor de IA y qué modelo se usan
if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
  throw new Error("Falta GOOGLE_GENERATIVE_AI_API_KEY en .env.local");
}

// Modelo rápido y con soporte nativo para salidas estructuradas
export const agentModel = google("gemini-3.5-flash-lite");