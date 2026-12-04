// The Act as list for the app's own data (Phase 8, requirement 6.1). Separate
// from lib/persona.ts so client components can use the persona helpers
// without bundling the /data JSON.
import { DEFAULT_LOCALE, type Locale } from "./i18n/config";
import { createT } from "./i18n/translate";
import { buildPersonaOptions, type PersonaOption } from "./persona";
import { getAssociations, getDegrees, getDegreesMeta } from "./static-data";

const catalogs = new Map<Locale, PersonaOption[]>();

/** One student per degree, then one author per association (built once per language). */
export function getPersonaOptions(locale: Locale = DEFAULT_LOCALE): PersonaOption[] {
  let catalog = catalogs.get(locale);
  if (!catalog) {
    catalog = buildPersonaOptions(getDegrees(), getDegreesMeta(), getAssociations(), createT(locale));
    catalogs.set(locale, catalog);
  }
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
