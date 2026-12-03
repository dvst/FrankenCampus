# Association rebrand

The 15 associations use fictional names. `data/associations.json` is the single source: `id`, `name`, `initials`, `category`, `color`, `tagline`, `description`. The app imports it at build time; the `associations` table only holds the rows that foreign keys and the stitching messages need (`display_name` = `name`, `theme` = `category`; `campus` is legacy and nullable).

The real names are private: they are stored only in `public.association_private` (service role only) and in the gitignored file `data/association-real-names.local.json`. Never put real names in tracked files. `lib/real-names.test.ts` fails if a tracked or untracked-but-not-ignored file contains a value from the local file.

## Ids

Current ids have no prefix, for example `ad-monstra`, `ghoul`, `graveyard-talks`. Migration `supabase/migrations/20250101000008_association_ids.sql` maps both earlier id sets to them, by id only:

- First set: `assoc-<old fictional slug>` (the pairing is listed in the migration).
- Second set: `assoc-<current id>`, plus `assoc-dead-talks` → `graveyard-talks`.

## Apply steps

1. **Pull the code.** `git pull`, then `npm install`.
2. **Prepare the local files** (both gitignored). Keys are the current ids.
   - `data/association-real-names.local.json`: copy `data/association-real-names.example.json` and replace each `REAL NAME HERE`.
   - `data/invite-codes.local.json`: see `data/invite-codes.example.json`.
3. **Run migrations** in order (SQL editor or `supabase db push`), including `20250101000006_association_private.sql` and `20250101000008_association_ids.sql`. Migration 8 upserts the current rows, repoints `association_authors`, `association_invites`, `association_responses`, `creature_associations` and `association_private`, and deletes the old rows. Invite hashes move with their rows, so current codes keep working.
4. **Seed.** `npm run seed`. It upserts the associations from the JSON, creatures, invite hashes and real names. If old association rows are still referenced it stops and asks for migration 8; unreferenced old rows are deleted. It never prints real names.
5. **Verify.**
   - `curl -s "$NEXT_PUBLIC_SUPABASE_URL/rest/v1/associations?select=id,display_name" -H "apikey: $NEXT_PUBLIC_SUPABASE_ANON_KEY"` returns the 15 current ids and names only.
   - Admin view: the query in `docs/ADMIN_QUERIES.md` shows 15 rows with `real_name` filled.
   - Anon cannot read `association_private`:
     `curl -s "$NEXT_PUBLIC_SUPABASE_URL/rest/v1/association_private?select=*" -H "apikey: $NEXT_PUBLIC_SUPABASE_ANON_KEY"` returns an error such as `permission denied for table association_private`, or an empty list, never names.
6. **Redeploy** the app so it ships the new data and code.

## Notes

- Git history holds earlier fictional names and ids. It never held real names.
