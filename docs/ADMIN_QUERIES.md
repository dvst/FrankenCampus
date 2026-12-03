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
