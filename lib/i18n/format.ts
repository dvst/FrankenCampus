// Message lookup and interpolation (Phase 8, requirement 5). Imports no
// dictionary, so Client Components can use it without bundling messages/*.json:
// the client gets the active dictionary from the server provider instead.

import type en from "../../messages/en.json";
import type { Locale } from "./config";

/** English is the reference shape; Spanish must match it (see messages.test.ts). */
export type Messages = typeof en;
export type MessageTree = { [key: string]: string | MessageTree };

/** Every leaf of the English dictionary as a dot path, e.g. "nav.creatures". */
type Leaves<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];
export type MessageKey = Leaves<Messages>;

export type MessageVars = Record<string, string | number>;
export type Translate = (key: MessageKey, vars?: MessageVars) => string;

/** What the server hands to the client provider. */
export type ClientI18n = { locale: Locale; messages: MessageTree };

/** The string at a dot path, or undefined when it is missing or not a string. */
export function lookup(tree: MessageTree, key: string): string | undefined {
  let node: string | MessageTree | undefined = tree;
  for (const part of key.split(".")) {
    if (typeof node !== "object" || node === null || !Object.hasOwn(node, part)) return undefined;
    node = node[part];
  }
  return typeof node === "string" ? node : undefined;
}

/** Replaces {name} with vars.name; unknown placeholders stay visible. */
export function interpolate(template: string, vars?: MessageVars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.hasOwn(vars, name) ? String(vars[name]) : match,
  );
}

/** Placeholder names in a message, sorted: "Hi {name}" gives ["name"]. */
export function placeholders(template: string): string[] {
  return [...template.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
}

/** t() over an already merged dictionary (client side); a missing key returns itself. */
export function translatorFrom(messages: MessageTree): Translate {
  return (key, vars) => interpolate(lookup(messages, key) ?? key, vars);
}
