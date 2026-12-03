# Association rebrand

The 15 associations use fictional names. The real names are private: they are stored only in `public.association_private` (service role only) and in the gitignored file `data/association-real-names.local.json`. Never put real names in tracked files. `lib/real-names.test.ts` fails if a tracked or untracked-but-not-ignored file contains a value from the local file.

## Old to new ids

| Old id | New id | New name |
| --- | --- | --- |
| assoc-drone-dreamers | assoc-ad-monstra | Ad Monstra |
| assoc-open-source-otters | assoc-ghoul | GHOUL |
| assoc-circuit-sirens | assoc-ai-scream | AI Scream Collective |
| assoc-byte-bakers | assoc-i2crypt | I2Crypt |
| assoc-moot-masters | assoc-dead-bate | Dead-Bate Club |
| assoc-campus-cooks | assoc-red-calavera | Red Calavera |
| assoc-pixel-pals | assoc-ghost-press | The Ghost Press |
| assoc-green-ledger | assoc-fang-finance | Fang Finance |
| assoc-market-minds | assoc-witch-consulting | Witch Consulting |
| assoc-trail-trekkers | assoc-spirits-abroad | Spirits Abroad Network |
| assoc-lab-coat-theatre | assoc-dead-talks | DEAD Talks |
| assoc-pitch-pirates | assoc-frankenstart | FrankenSTART |
| assoc-rights-roundtable | assoc-iuris-mortis | Iuris Mortis |
| assoc-night-owls-dev | assoc-innovamp-ai | InnoVAMP AI |
| assoc-gearheads | assoc-isa | ISA: Inter-Spirit Association |

The old-to-new pairing is by closest theme where one existed. Campus and color stay with the old row's position.

## Apply steps

1. **Pull the code.** `git pull`, then `npm install`.
2. **Prepare the local files** (both gitignored).
   - `data/association-real-names.local.json`: copy `data/association-real-names.example.json` and replace each `REAL NAME HERE`. Keys are the new ids.
   - `data/invite-codes.local.json`: keys must be the new ids.
3. **Run migrations.** Apply `supabase/migrations/20250101000006_association_private.sql` (SQL editor or `supabase db push`). It creates `association_private` with RLS on, no policies, and all privileges revoked from `anon` and `authenticated`.
4. **Migrate the live ids.** If the live DB has data, run `scripts/migrate-association-ids.sql` once in the SQL editor. It inserts the new rows, repoints `association_authors`, `association_invites`, `association_responses` and `creature_associations`, and deletes the old rows, all in one transaction. If the DB holds nothing worth keeping (no authors, responses or invites), skip this script and delete the old association rows by hand before the seed.
5. **Seed.** `npm run seed`. It upserts the new associations and creatures, the invite hashes, and the real names into `association_private`. It prints a skip message when a local file is missing and never prints real names.
   Run step 4 before step 5 so the old rows are repointed instead of orphaned. Authors keep their membership and responses carry over.
6. **Verify.**
   - Admin view works: run the query in `docs/ADMIN_QUERIES.md`. It shows 15 rows with `real_name` filled.
   - Anon cannot read it. With the anon key (from your own shell, do not paste the key into docs):
     `curl -s "$NEXT_PUBLIC_SUPABASE_URL/rest/v1/association_private?select=*" -H "apikey: $NEXT_PUBLIC_SUPABASE_ANON_KEY"`
     Expect an error such as `permission denied for table association_private`, or an empty list, never names.
   - `curl -s "$NEXT_PUBLIC_SUPABASE_URL/rest/v1/associations?select=id,display_name" -H "apikey: $NEXT_PUBLIC_SUPABASE_ANON_KEY"` returns only fictional names and new ids.
7. **Redeploy** the app so it ships the new data and code.

## Notes

- Stale local invite codes: invite hashes follow the association id. After step 4 the existing hashes move with the rows, so current codes keep working.
- Git history still holds the previous fictional names and ids. It never held real names.
