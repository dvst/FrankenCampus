// The Act as list for the app's own data (Phase 8, requirement 6.1). Separate
// from lib/persona.ts so client components can use the persona helpers
// without bundling the /data JSON.
import { buildPersonaOptions, type PersonaOption } from "./persona";
import { getAssociations, getDegrees, getDegreesMeta } from "./static-data";

let catalog: PersonaOption[] | null = null;

/** One student per degree, then one author per association (built once). */
export function getPersonaOptions(): PersonaOption[] {
  catalog ??= buildPersonaOptions(getDegrees(), getDegreesMeta(), getAssociations());
  return catalog.map((o) => ({ ...o }));
}

/** Ids accepted by the actAs Server Action. */
export function getPersonaIds(): { associationIds: string[]; degreeIds: string[] } {
  const options = getPersonaOptions();
  return {
    associationIds: options.flatMap((o) => (o.associationId ? [o.associationId] : [])),
    degreeIds: options.flatMap((o) => (o.degreeId ? [o.degreeId] : [])),
  };
}
