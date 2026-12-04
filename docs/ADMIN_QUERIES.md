# Admin queries

Run these in the Supabase SQL editor (it uses a privileged role). Client keys cannot read `association_private`.

## Map each association to its real name

```sql
select a.id, a.display_name, p.real_name
from public.associations a
left join public.association_private p on p.association_id = a.id
order by a.id;
```

A `null` in `real_name` means the real-names file has not been seeded for that association.

## Legacy creatures (Phase 7)

Creatures whose association count is not 2 are "legacy". Migration `20250101000009_pair_rule.sql` flags them (`creatures.legacy`), prints each one as `legacy: <id> (<n> associations)` in the migration notes, and deletes nothing. The app still shows them, with a "Legacy" badge on the card, detail page and author panel (`isLegacy` in `lib/creatures.ts`, `LegacyBadge` component).

```sql
select id from public.creatures where legacy order by id;
```
