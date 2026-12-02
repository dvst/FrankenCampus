// Task 3 comparison: 10 creatures against Nova 2 Lite and Nova Pro.
// Run: npm run compare-models   (add `-- --dry-run` to only check imports, no AWS call)
import {
  BedrockRuntimeClient,
  ConverseCommand,
} from "@aws-sdk/client-bedrock-runtime";
import {
  MAX_TOKENS,
  SYSTEM_PROMPT,
  TEMPERATURE,
  buildUserPrompt,
  parseModelJson,
} from "../lib/bedrock";

const MODELS = ["us.amazon.nova-2-lite-v1:0", "amazon.nova-pro-v1:0"];

const CASES: { themes: string[]; topic: string }[] = [
  { themes: ["Robótica", "Inteligencia artificial"], topic: "Un taller para construir un robot que clasifique residuos del campus" },
  { themes: ["Derecho", "Debate"], topic: "Un juicio simulado sobre la propiedad intelectual de obras generadas por IA" },
  { themes: ["Medicina", "Salud"], topic: "Charla sobre primeros auxilios básicos para estudiantes" },
  { themes: ["Ciberseguridad"], topic: "Hackathon de 24 horas para encontrar fallos en una app de ejemplo" },
  { themes: ["Biología", "Sostenibilidad"], topic: "Taller de compostaje y huerto urbano en la facultad" },
  { themes: ["Economía", "Emprendimiento"], topic: "Maratón para crear un plan de negocio de una startup universitaria" },
  { themes: ["Arquitectura"], topic: "Taller de maquetas con materiales reciclados" },
  { themes: ["Física", "Astronomía"], topic: "Charla sobre agujeros negros con observación con telescopio" },
  { themes: ["Psicología"], topic: "Taller para gestionar el estrés en época de exámenes" },
  { themes: ["Ingeniería informática", "Videojuegos"], topic: "Game jam de un fin de semana con tema monstruos" },
];

const client = new BedrockRuntimeClient({
  region: process.env.AWS_REGION,
  maxAttempts: 1,
});

async function run(modelId: string, i: number) {
  const c = CASES[i];
  const t0 = Date.now();
  try {
    const r = await client.send(
      new ConverseCommand({
        modelId,
        system: [{ text: SYSTEM_PROMPT }],
        messages: [
          {
            role: "user",
            content: [
              { text: buildUserPrompt({ associationThemes: c.themes, topic: c.topic }) },
            ],
          },
        ],
        inferenceConfig: { maxTokens: MAX_TOKENS, temperature: TEMPERATURE },
      }),
      { abortSignal: AbortSignal.timeout(30_000) },
    );
    const text = (r.output?.message?.content ?? []).map((b) => b.text ?? "").join("");
    const json = parseModelJson(text) as Record<string, unknown> | undefined;
    const rawStrict = (() => {
      try {
        JSON.parse(text.trim());
        return true;
      } catch {
        return false;
      }
    })();
    return { ms: Date.now() - t0, valid: !!json && typeof json === "object", rawStrict, json };
  } catch (e) {
    const err = e as { name?: string; message?: string };
    return { ms: Date.now() - t0, valid: false, rawStrict: false, error: `${err.name}: ${err.message}` };
  }
}

async function main() {
  for (const m of MODELS) {
    console.log(`\n===== ${m} =====`);
    let valid = 0, strict = 0, errors = 0, total = 0;
    for (let i = 0; i < CASES.length; i++) {
      const r = await run(m, i);
      total += r.ms;
      if (r.valid) valid++;
      if (r.rawStrict) strict++;
      if ("error" in r && r.error) errors++;
      console.log(`#${i + 1} ${r.ms}ms valid=${r.valid} strictJSON=${r.rawStrict}`);
      console.log(JSON.stringify("json" in r ? r.json : r.error, null, 1));
    }
    console.log(`SUMMARY ${m}: valid ${valid}/10, strict ${strict}/10, errors ${errors}, avg ${Math.round(total / 10)}ms`);
  }
}
if (process.argv.includes("--dry-run")) {
  console.log(`dry-run OK: imports resolved, ${CASES.length} cases, models: ${MODELS.join(", ")}`);
} else {
  main();
}
