// check-anthropic.mjs - Comprueba que tu clave de Anthropic funciona.
// Uso (Node 18+, sin dependencias):
//   node check-anthropic.mjs
// Lee ANTHROPIC_API_KEY y LLM_MODEL_ID del entorno o de .env.local.
// Hace UNA llamada minima (16 tokens de salida). No imprime la clave.
import { readFileSync, existsSync } from "node:fs";

function loadEnv(file) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
loadEnv(".env.local");
loadEnv(".env");

const key = process.env.ANTHROPIC_API_KEY;
const model = process.env.LLM_MODEL_ID || "claude-haiku-5-5";
if (!key) {
  console.error("FALTA ANTHROPIC_API_KEY (en el entorno o en .env.local).");
  process.exit(2);
}

function explain(status, body) {
  const t = body?.error?.type;
  const code = body?.error?.details?.error_code;
  if (status === 401) return "CLAVE INVALIDA o revocada: crea una nueva en la consola.";
  if (status === 402) return "PROBLEMA DE FACTURACION: revisa metodo de pago y credito en la consola.";
  if (status === 403) return "SIN PERMISO: la clave no puede usar este modelo/workspace.";
  if (status === 404) return "MODELO NO ENCONTRADO: revisa LLM_MODEL_ID.";
  if (status === 400 && /specified.*usage limits/i.test(body?.error?.message || ""))
    return "LIMITE DE GASTO PROPIO ALCANZADO (el que pusiste en la consola): subelo o espera al mes siguiente.";
  if (status === 400) return "PETICION INVALIDA: " + (body?.error?.message || "");
  if (status === 429 && code === "enforced_spend_limit_reached")
    return "TOPE MENSUAL DE LA CUENTA ALCANZADO: no sirve reintentar.";
  if (status === 429) return "LIMITE DE VELOCIDAD: espera unos segundos y reintenta.";
  if (status === 529) return "ANTHROPIC SATURADO (overloaded): reintenta en un momento.";
  if (status >= 500) return "ERROR DEL SERVIDOR de Anthropic: reintenta; si persiste, mira status.claude.com.";
  return "ERROR " + status + " " + (t || "");
}

const t0 = Date.now();
try {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model,
      max_tokens: 16,
      messages: [{ role: "user", content: "Say OK" }],
    }),
    signal: AbortSignal.timeout(20000),
  });
  const ms = Date.now() - t0;
  const body = await res.json().catch(() => ({}));
  const rid = res.headers.get("request-id") || body.request_id || "n/d";
  if (res.ok) {
    const text = body.content?.[0]?.text ?? "";
    console.log(`OK  modelo=${model}  ${ms} ms  respuesta="${text.trim()}"  request-id=${rid}`);
    process.exit(0);
  }
  console.error(`FALLA  HTTP ${res.status}  modelo=${model}  ${ms} ms  request-id=${rid}`);
  console.error(explain(res.status, body));
  process.exit(1);
} catch (e) {
  console.error("FALLA de red o timeout: " + (e.name === "TimeoutError" ? "mas de 20 s sin respuesta" : e.message));
  process.exit(1);
}
