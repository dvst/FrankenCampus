import type { CreatureFormat } from "./types";

// Pre-generated example creatures for demo mode. Static data: showing one
// never calls Amazon Bedrock and never writes to the database.

export type DemoCreature = {
  id: string;
  title: string;
  summary: string;
  format: CreatureFormat;
  topic: string;
};

export const DEMO_CREATURES: readonly DemoCreature[] = [
  {
    id: "demo-taller-datos-abiertos",
    title: "Taller del Laboratorio de Datos Abiertos",
    summary:
      "Un taller práctico donde el alumnado limpia, cruza y visualiza datos públicos del campus para detectar patrones de uso de los espacios comunes.",
    format: "workshop",
    topic: "Análisis de datos abiertos",
  },
  {
    id: "demo-juicio-simulado-ia",
    title: "Juicio simulado: la IA en el aula",
    summary:
      "Dos equipos defienden y cuestionan el uso de herramientas de inteligencia artificial en los trabajos académicos, con un jurado formado por estudiantes.",
    format: "mock-trial",
    topic: "Ética de la inteligencia artificial",
  },
  {
    id: "demo-hackathon-campus-sostenible",
    title: "Hackathon del Campus Sostenible",
    summary:
      "Un fin de semana para prototipar ideas que reduzcan el consumo de energía y papel en la universidad, con mentores de varias titulaciones.",
    format: "hackathon",
    topic: "Sostenibilidad y tecnología",
  },
];

/** Returns a demo creature, never the same one twice in a row when `previousId` is given. */
export function pickDemoCreature(previousId?: string): DemoCreature {
  const pool =
    DEMO_CREATURES.length > 1
      ? DEMO_CREATURES.filter((c) => c.id !== previousId)
      : DEMO_CREATURES;
  return pool[Math.floor(Math.random() * pool.length)];
}
