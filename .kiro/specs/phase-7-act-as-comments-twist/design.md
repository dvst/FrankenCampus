# Design: Phase 7

Adapt names to the existing code (`lib/role.ts`, `lib/get-role.ts`, `lib/respond.ts`, `lib/lab*.ts`, `app/components/*`). Do not rewrite working modules.

## Act as (Req 1)

Keep Supabase anonymous sessions as the identity. The chosen role is stored **in the database for that anonymous user**, so existing RLS functions that check `association_authors` keep working.

Migration `..._act_as.sql`:
```sql
create or replace function public.act_as(p_association text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'no_session'; end if;
  delete from public.association_authors where user_id = auth.uid();
  if p_association is not null then
    if not exists (select 1 from public.associations where id = p_association) then raise exception 'not_found'; end if;
    insert into public.association_authors (user_id, association_id) values (auth.uid(), p_association);
  end if;
end $$;
grant execute on function public.act_as(text) to authenticated;
```
(Adapt column names to the real `association_authors` table.)

- Server action `actAs(role)`: `ensureSession()` (anonymous), then `rpc('act_as', { p_association: role === 'student' ? null : id })`, then `revalidateTag` for role-dependent data.
- `getRole()` already reads `association_authors`; it now returns `{ role: 'student' | 'author', associationId }`.
- `components/ActAsSelect.tsx` (client): `<select>` in the TopBar (desktop) and in the menu (mobile), `useTransition`, shows a spinner while switching.
- "Reset my demo identity": server action `signOut()` then redirect home; next action creates a new anonymous user.
- `ENABLE_ACCOUNTS` env (default false) hides `/author/sign-in`, invite form and notifications that depend on accounts.
- Reference implementation (tested): demo role switcher in the `rewrite` branch (`components/DemoRoleSelect.tsx`, `app/actions.ts` `setDemoRoleAction`).

## Pairs (Req 2)
- `lab-schema.ts`: `associationIds: z.array(...).length(2)` plus uniqueness; server check before any model call.
- Migration: `app_settings` vote threshold = 2; convert seed and demo creatures to pairs (keep the first two associations).
- Legacy rendering (Req 2.5): a helper `displayAssociations(creature)` returns `associationIds.slice(0, 2)`. The drawing, the stitching animation and the badges use it, so legacy creatures with 3 associations show only the first two colours and badges, like new ones.

## Creative twist (Req 3)

Prompt (system), added to the existing guardrails:
```
You design ONE student activity that two associations could run together.
Start from the student's idea, then make it better: find an angle that only this pair could deliver,
using what each association brings. Do not just repeat the idea.
Ground it in the degree and one of its topics.
Return "twist": the unexpected angle in one sentence, and "fromYourIdea": what you kept from the student's idea.
```
User prompt includes, per association: name, `about`, `brings`, `activities`; the degree and its topics; the idea inside `<idea></idea>`.

Validation in `lab-schema.ts`:
- zod for the new fields.
- `contributions` ids equal the selection.
- `tooLiteral(idea, out)`: Jaccard overlap of lowercased word sets (length > 3) between idea and `title + summary`; reject when > 0.8.

Demo vault: `lib/demo-creatures.ts` builds the twist from a table keyed by the two categories, e.g. `aerospace + journalism → "Every test flight becomes a live-reported mission, with a launch log anyone can follow."`, with a generic fallback "<A> brings <brings A>; <B> turns it into <brings B>."

Demo vault differentiation (Req 3.8): the category-pair template covers only the twist. `lib/demo-creatures.ts` also builds `title`, `summary`, `topic` and `contributions` from the idea, degree topics and each association's `brings`/`activities`, picking template variants with a deterministic hash of (idea, degree, pair). It then checks that these fields pass the same `tooLiteral` overlap test as model output, and that they differ from the other demo creatures already stored for the same category pair (compared by normalised text). On a clash it rotates to the next variant, up to the number of variants, and then appends a degree topic to the title.

Detail page: `TwistBox` (accent border, ⚡ icon), "From your idea" line, contributions grid.

## Comments (Req 4)

Migration `..._comments.sql`:
```sql
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  creature_id text not null references public.creatures on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  body text not null check (char_length(body) between 3 and 500),
  tag text check (tag in ('like','dislike','idea')),
  kind text not null default 'comment' check (kind in ('comment','next_step')),
  association_id text,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index comments_creature on public.comments (creature_id, kind, created_at desc);
create index comments_user_time on public.comments (user_id, created_at);
alter table public.comments enable row level security;
create policy "read visible comments" on public.comments for select using (not hidden);
create policy "post own plain comment" on public.comments for insert
  with check (user_id = auth.uid() and kind = 'comment' and association_id is null
    and (select count(*) from public.comments c where c.user_id = auth.uid() and c.created_at > now() - interval '10 minutes') < 5);

-- next steps and hiding go through functions that check the author role for one of the pair
create function public.post_next_step(p_creature text, p_association text, p_body text) returns uuid ...
create function public.hide_comment(p_comment uuid) returns void ...
```
Both functions: `security definer`, check `association_authors` for `auth.uid()` and that the association is in the creature's pair.

- Server actions `postComment`, `postNextStep`, `hideComment`: zod validation, word filter (`lab-guard.ts`), then insert/rpc; `revalidateTag('comments:'+id)`.
- Alias: `lib/alias.ts`: FNV-1a of user id → adjective + monster + number (`Sleepy Ghoul #42`); lists of ~20 adjectives and ~20 monsters.
- Components: `Comments.tsx` (server: fetch visible comments, next steps first), `CommentForm.tsx` (client: tag chips, textarea with counter, "Post as next step" toggle only for authors of the pair), `CommentItem.tsx` (alias, tag, relative time, hide button for authors).
- Count on cards: one grouped query per list (`select creature_id, count(*) ... group by`), not one per card.

## Association profiles (Req 5)
- `data/associations.json` (provided) adds `about`, `activities`, `members`, `brings`. Update the `Association` type and `validate-data.ts`.
- New routes `/associations` and `/associations/[id]`; add "Associations" to the main menu.
- Lab picker card: tagline visible; `ⓘ` button opens a small popover with `about` and `brings` (keyboard: Enter/Escape).

## Pickers and author grid (Req 6)
- `AssociationPicker` (checkbox group styled as cards, max 2, filter), `DegreePicker` (radio chips), `PairSummary`.
- Author grid: `grid-template-columns: repeat(auto-fill, minmax(260px, 340px)); justify-content: center`.

## Page transitions (Req 7)

Proven approach (from the `rewrite` branch, works with Next 16.4 and React 19.3):
- `components/TLink.tsx`: wraps `next/link`; on a plain left click to an internal URL it calls `navigateWithTransition(href, router)` and prevents the default.
- `components/ViewTransitions.tsx`: `navigateWithTransition` calls `document.startViewTransition(() => new Promise(resolve => { pending = resolve; router.push(href); setTimeout(resolve, 2500) }))`; a component mounted in the layout resolves `pending` in a `useEffect` on `usePathname()` / `useSearchParams()` change (wrap it in `<Suspense>`).
- Feature detection and `prefers-reduced-motion` → return false and let `Link` navigate normally.
- CSS: `main { view-transition-name: main }`, `.topbar { view-transition-name: topbar }`, `::view-transition-old(main)` fade out 160 ms, `::view-transition-new(main)` fade and slide in 220 ms; card and detail art `style={{ viewTransitionName: 'art-' + id }}`; reduced motion disables all animations.
- Replace `Link` with `TLink` in nav, cards, breadcrumbs and buttons that navigate.

## Themes (Req 8)
- `styles/themes.css` (provided, 9 themes, all contrast-checked); import it from the global CSS and map the existing variables to it. Inline pre-paint script in `app/layout.tsx`, `ThemePicker` swatches in the menu.

## Testing
- Unit: `act_as` role checks in server actions, pair schema, `tooLiteral`, alias determinism, comment validation and rate limit message, demo twist.
- Manual: `docs/qa-phase7.md`.
