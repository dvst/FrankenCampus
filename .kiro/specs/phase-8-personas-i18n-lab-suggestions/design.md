# Design: Phase 8

Adapt to the existing code (`app/components/*`, `lib/*`, migrations). Reuse Phase 7 pieces: `act-as.ts`, `ActAsSelect`, `ThemePicker`, `Comments`, `StitchAction`, `lab-schema.ts`, `bedrock.ts`, `limits.ts`.

## Data
- `data/degrees-meta.json` (provided): `{ [degreeId]: { code, icon, color, name_es, student } }`. Merge in `static-data.ts`; validate in `validate-data.ts` (every degree has meta).
- `data/i18n/associations.es.json` (provided): Spanish `tagline, description, about, activities, members, brings` per association id. Names stay the same in both languages.

## Personas (Req 6, 7)
Migration `..._personas.sql`:
```sql
alter table public.association_authors ... -- unchanged
create table if not exists public.demo_personas (
  user_id uuid primary key references auth.users on delete cascade,
  kind text not null check (kind in ('student','author')),
  degree_id text references public.degrees (id),
  association_id text references public.associations (id),
  updated_at timestamptz not null default now(),
  check ((kind = 'student' and degree_id is not null and association_id is null)
      or (kind = 'author' and association_id is not null))
);
alter table public.demo_personas enable row level security;
create policy "read own persona" on public.demo_personas for select using (user_id = auth.uid());
```
- Extend `act_as(p_association text, p_degree text default null)`: upsert `demo_personas`; keep the `association_authors` row in sync (delete for students, single row for authors) so existing checks work.
- `getPersona()` server helper returns `{ kind, degreeId?, associationId?, label }`; `getRole()` derives from it.
- Persona list for the selector: students from `degrees-meta.json` (`student` name), authors from associations.

Comments: migration adds `persona_kind text, persona_degree text, persona_association text` to `comments`, filled **by the server/RPC from `demo_personas` at insert** (never from the client). Update the insert policy or move plain comments to an RPC `post_comment(p_creature, p_body, p_tag)` that copies the persona.

Label rules (`lib/comment-view.ts`):
- student: `${degree.icon} ${degree.code} ${t('student')} · ${aliasFor(userId + ':' + degreeId)}`
- author: association badge + `t('teamOf', { name })`
- legacy (no persona): current alias.
Seeding the alias with the persona makes the same visitor look different per persona.

## Lean top bar (Req 3) and theme picker (Req 2)
- Height 56 px: `min-height: 56px; padding-block: 6px`; logo 28 px; links 14–15 px semibold; no second row.
- `PersonaPill` (client): button with icon + label, opens the Act as listbox (grouped: Students, Authors; type-ahead search when open).
- `SiteMenu`: Theme (swatch grid), Language (EN/ES segmented control), Take the tour, Reset my demo identity.
- Theme picker: in `onSelect` call `setOpen(false)` and `buttonRef.current?.focus()`.
- Demo banner → toast at bottom-left, dismissed state in localStorage (try/catch).

## Living creatures (Req 4)
SVG gets a wrapper class by status: `creature--alive`, `creature--stitching`, `creature--proposed`.
```css
@media (prefers-reduced-motion: no-preference) {
  .creature--alive .body-group { animation: breathe 3.2s ease-in-out infinite; animation-delay: var(--offset); transform-origin: 50% 90%; }
  .creature--alive .eyes { animation: blink 5s infinite; animation-delay: var(--offset); transform-origin: center; }
  .creature--alive .accessory { animation: wiggle 2.6s ease-in-out infinite; animation-delay: var(--offset); }
  .creature--stitching .seam { stroke-dasharray: 6 6; animation: sew 1.4s linear infinite; }
  .creature--stitching .needle { animation: needle 1.4s ease-in-out infinite; }
  .creature--stitching .spark { animation: spark 2.8s ease-out infinite; }
}
@keyframes breathe { 50% { transform: translateY(-3px) scale(1.015); } }
@keyframes blink { 0%, 92%, 100% { transform: scaleY(1); } 95% { transform: scaleY(.1); } }
@keyframes wiggle { 50% { transform: rotate(4deg); } }
@keyframes sew { to { stroke-dashoffset: -24; } }
@keyframes needle { 0% { transform: translateY(0); } 50% { transform: translateY(40px); } 100% { transform: translateY(0); } }
@keyframes spark { 0%, 70% { opacity: 0; } 80% { opacity: 1; } 100% { opacity: 0; transform: scale(1.6); } }
.creature--proposed { filter: saturate(.7); }
@media (prefers-reduced-motion: reduce) { .creature--alive { filter: drop-shadow(0 0 8px var(--ok)); } }
```
- `--offset` from the creature hash (0 to 3 s), set as an inline style.
- Add `needle` and `spark` groups to the SVG only for Stitching.
- Pause off screen: an `IntersectionObserver` in a tiny client wrapper toggles `data-paused` → `animation-play-state: paused`.

## English and Spanish (Req 5)
- No routing change. Locale from cookie `fc_locale` (set by the switcher), else `Accept-Language`, else `en`.
- Dictionaries `messages/en.json`, `messages/es.json`; helper `getT()` (server) and `useT()` (client, via a provider in the layout). No new dependency needed; `next-intl` is acceptable if Kiro prefers it.
- `lib/i18n-data.ts`: `localizeAssociation(a, locale)`, `localizeDegree(d, locale)`.
- Creatures: migration adds `i18n jsonb not null default '{}'` with `{ "es": { title, summary, topic, twist, fromYourIdea, contributions } }` (English stays in the existing columns). `localizeCreature(c, locale)` falls back to English.
- Seed and demo creatures: add Spanish in the seed script.
- Test `messages.test.ts`: both dictionaries have the same keys.

## Stitching actions on the detail page (Req 8)
- Reuse the author panel logic (`lib/respond.ts`). New `CreatureDecision` client component under the stepper: for each association of the pair where the persona is author and the status allows it: Accept, Decline, optional note (posted as a next step on Accept).
- Server action re-checks persona; then `revalidateTag` for the creature, lists and the association page; the client shows the new status optimistically.

## Lab suggestions (Req 9, 10)
Flow:
1. `suggestAction({ idea, topic? })` → limits check (one attempt) → one Bedrock call → 3 suggestions → stored in `lab_suggestions` (id, user_id, locale, payload jsonb, created_at, expires in 1 h) → returned to the client.
2. `pickAction({ suggestionSetId, index })` → loads the set (own user only, not expired, not used) → creates the creature in the active language → translation call to the other language (Nova Lite, `max_tokens` 800, JSON with the same fields) → saves `i18n` → marks the set used. If translation fails, save anyway and retry translation lazily on first view in the other language.
3. Manual flow: Phase 7 `runLab` with 2 associations (one attempt).

Prompt for suggestions (adds to Phase 7 guardrails): give all 15 associations (id, name, brings, activities) and the degree with topics; ask for 3 suggestions with **three different pairs** that fit the idea, each improving the topic. Output:
```json
{ "rejected": false, "reason": null,
  "suggestions": [ { "associationIds": ["a","b"], "topic": "...", "title": "...", "format": "...",
                     "summary": "...", "twist": "...", "fromYourIdea": "...",
                     "contributions": [ {"associationId":"a","role":"..."}, {"associationId":"b","role":"..."} ] } ] }
```
Validation (zod + checks): exactly 3; each pair has 2 valid, different ids; the 3 pairs are different; contributions match each pair; `tooLiteral` per suggestion. `max_tokens` 1600 for this call only; temperature 0.7.

Demo vault: pick 3 pairs by keyword overlap between the idea and `brings`/`activities`/category, deterministic by idea hash, and build each with the Phase 7 demo template.

UI: idea box → "Suggest" → stitching animation → 3 cards side by side (stacked on mobile) with pair badges, title, topic, twist, contributions → "Bring this one to life" on each → redirect to the creature page. "Choose the associations myself" link opens the Phase 7 picker.

Limits: `lib/limits.ts` reads `LAB_DAILY_LIMIT`, `LAB_JUDGE_DAILY_LIMIT`, `DAILY_GLOBAL_CAP` through `lib/env.ts` with `parsePositiveInt(value, default)`; tests for invalid values.

## Association search (Req 11)
- `lib/association-search.ts`: build a normalised index (lowercase, accents removed) from English and Spanish fields; `search(query, interest)`; interest groups constant.
- `/associations` page: client `AssociationBrowser` with input, chips, count, `useSearchParams` sync (replace, no scroll), empty state.

## Association profile page (Req 12)
- Layout: CSS grid `grid-template-columns: 300px minmax(0, 1fr) 340px` ≥ 1200 px; two columns (profile + main, decisions below) ≥ 900 px; one column below.
- Queries (`lib/association-stats.ts`): one query for the creatures of the association with status and timestamps; compute in code: score, weekly buckets for 8 weeks, change vs previous 8 weeks, average answer time (from `association_responses.created_at` minus the time the creature reached Voted; if that timestamp does not exist, add `voted_at` in a migration and set it in the vote trigger), accepted vs declined counts.
- `DotMatrix` component: SVG grid, columns = days or weeks, colours from theme variables; `<table class="sr-only">` with the same numbers.
- Tabs: About (about, activities, members, brings), Creatures (cards with search and status chips), Next steps (latest next-step comments of this association, linking to each creature).
- "Waiting for your answer": reuses `CreatureDecision`.

## Testing
- Unit: persona labels, act_as with degree, theme picker closes, i18n key parity, localize helpers, suggestion validation (3 distinct pairs), limits from env, search normalisation and interest groups, association stats buckets.
- Manual: `docs/qa-phase8.md`.
