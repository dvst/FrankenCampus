import { AsyncLocalStorage } from "node:async_hooks";

// Server-side timing (requirement 1.9).
//
// `timed(label, fn)` measures `fn`, logs one JSON line `{event, label, ms}`
// and, when it runs inside `withServerTiming`, records the entry so the Route
// Handler can return it in a `Server-Timing` header.
//
// Every Supabase request is timed through `timedFetch`, which the server and
// admin clients pass as their `global.fetch`, so no call site needs wrapping.
//
// Pages stream their HTML, and Next.js sends the response headers before any
// Server Component query finishes, so pages only get the log lines. Route
// Handlers build their whole response first and get the header as well.
//
// Server only: `node:async_hooks` keeps this module out of client bundles.
// `performance.now()` is safe under Cache Components (Next.js treats it as
// telemetry, not as an unstable value).

export type TimingEntry = { label: string; ms: number };

const store = new AsyncLocalStorage<TimingEntry[]>();

// Keeps the header small even if a handler makes many queries.
const MAX_HEADER_ENTRIES = 40;

function round(ms: number): number {
  return Math.round(ms * 10) / 10;
}

function record(label: string, ms: number, failed: boolean): void {
  const entry: TimingEntry = { label, ms: round(ms) };
  console.log(
    JSON.stringify({ event: "timing", ...entry, ...(failed ? { error: true } : {}) }),
  );
  store.getStore()?.push(entry);
}

/** Runs `fn`, logs its duration as JSON and records it for `Server-Timing`. */
export async function timed<T>(
  label: string,
  fn: () => T | PromiseLike<T>,
): Promise<T> {
  const start = performance.now();
  try {
    const result = await fn();
    record(label, performance.now() - start, false);
    return result;
  } catch (e) {
    record(label, performance.now() - start, true);
    throw e;
  }
}

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

/**
 * Short label for a Supabase request, built from its path and method only.
 * Query strings (filters, ids) and headers (keys, tokens) are never logged.
 *   /rest/v1/creatures      -> db.creatures.get
 *   /rest/v1/rpc/fn_name    -> rpc.fn_name
 *   /auth/v1/user           -> auth.user
 */
export function supabaseLabel(url: string, method = "GET"): string {
  let path: string;
  try {
    path = new URL(url).pathname;
  } catch {
    return "supabase.unknown";
  }
  const parts = path.split("/").filter(Boolean);
  const [service, , first, second] = parts;
  const verb = method.toLowerCase();
  if (service === "rest") {
    if (first === "rpc" && second) return `rpc.${second}`;
    return `db.${first ?? "root"}.${verb}`;
  }
  if (service === "auth") return `auth.${first ?? "root"}`;
  return `supabase.${service ?? "root"}`;
}

/** A `fetch` for Supabase clients that times every request with `timed`. */
export function timedFetch(): typeof fetch {
  return (input, init) => {
    const method =
      init?.method ?? (input instanceof Request ? input.method : "GET");
    // Resolve the global fetch at call time so Next.js' own fetch is used.
    return timed(supabaseLabel(requestUrl(input), method), () =>
      fetch(input, init),
    );
  };
}

/** Header metric names must be HTTP tokens; anything else becomes `_`. */
function metricName(label: string): string {
  return label.replace(/[^A-Za-z0-9!#$%&'*+\-.^_`|~]/g, "_") || "unnamed";
}

/** Formats entries as a `Server-Timing` value: `name;dur=12.3, ...`. */
export function formatServerTiming(
  entries: TimingEntry[],
  totalMs?: number,
): string {
  const parts = entries
    .slice(0, MAX_HEADER_ENTRIES)
    .map((e) => `${metricName(e.label)};dur=${round(e.ms)}`);
  if (totalMs !== undefined) parts.push(`total;dur=${round(totalMs)}`);
  return parts.join(", ");
}

function withHeader(response: Response, value: string): Response {
  if (!value) return response;
  try {
    response.headers.append("Server-Timing", value);
    return response;
  } catch {
    // Immutable headers (for example Response.redirect): copy the response.
    const headers = new Headers(response.headers);
    headers.append("Server-Timing", value);
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }
}

/**
 * Wraps a Route Handler: collects every `timed` entry made while it runs and
 * returns them, plus the handler total, in the `Server-Timing` header.
 */
export function withServerTiming<A extends unknown[]>(
  handler: (...args: A) => Response | Promise<Response>,
): (...args: A) => Promise<Response> {
  return (...args: A) => {
    const entries: TimingEntry[] = [];
    return store.run(entries, async () => {
      const start = performance.now();
      const response = await handler(...args);
      return withHeader(
        response,
        formatServerTiming(entries, performance.now() - start),
      );
    });
  };
}
