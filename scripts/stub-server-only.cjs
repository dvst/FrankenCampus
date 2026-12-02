// Preload for CLI scripts: makes `import "server-only"` a no-op outside Next.js.
// lib/bedrock.ts keeps its `server-only` guard; only scripts load this stub.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Module = require("node:module");
const originalLoad = Module._load;
Module._load = function (request, ...rest) {
  if (request === "server-only") return {};
  return originalLoad.call(this, request, ...rest);
};
