# FrankenCampus

FrankenCampus is a campus app where students stitch together creatures that combine student associations and a degree. Students vote on creatures, association authors accept or decline them, and an accepted creature comes alive. A lab page asks an Amazon Bedrock model to write a new creature, and each creature gets a deterministic comic drawing composed from SVG parts (body, head, eyes, mouth and one accessory per association) in a Halloween theme.

All associations, degrees, creatures and people in the seed data and demo creatures are fictional. See `docs/REBRAND.md` for how association real names are kept private.

- Live app: set your Vercel URL here after the first deploy, for example `https://<your-project>.vercel.app` (steps in [`docs/DEPLOY.md`](docs/DEPLOY.md)).
- Stack: Next.js (App Router), Supabase (Postgres, anonymous auth), Amazon Bedrock (Converse API), Vercel.
- License: [MIT](LICENSE).

## Supabase setup

1. Create a project at [supabase.com](https://supabase.com).
2. In **Authentication → Sign In / Providers**, enable **Allow anonymous sign-ins**.
3. Copy `.env.example` to `.env.local` and fill in the project URL, the anon key and the service role key (Project Settings → API).
   `SUPABASE_SERVICE_ROLE_KEY` is used only by the seed script. Never use it in app code or expose it to the browser.
4. Apply the migrations in `supabase/migrations`, in order, via the SQL editor (or `supabase db push`):
   - `20250101000000_create_tables.sql`
   - `20250101000001_rls_votes_trigger.sql`
   - `20250101000002_associations_stitching.sql` (Phase 3: author membership, invites, responses, notifications, status recompute, `link_author` and `respond_to_creature` functions)
   - `20250101000003_author_panel_states.sql` (Phase 3: `author_panel_states` function for the association panel)
   - `20250101000004_student_lab.sql` (Phase 4: `lab_attempts`, `creature_reports`, `creatures.hidden`, the hide trigger and `check_lab_limits`)
   - `20250101000005_lab_rejections.sql` (Phase 5: `lab_rejections`, used for the temporary block after repeated rejected topics)
   - `20250101000006_association_private.sql` (service-role-only table for the private association names, loaded by `npm run seed`)
   - `20250101000007_indexes.sql` (indexes for filtered and joined columns)
   - `20250101000008_association_ids.sql` (moves associations to the ids in `data/associations.json`)
   - `20250101000009_pair_rule.sql` (Phase 7: every new creature combines exactly 2 associations; older creatures are flagged legacy)
   - `20250101000013_pair_threshold.sql` (Phase 7: vote threshold 2; seed creatures become pairs)
   - `20250101000010_creature_description.sql` (Phase 7: `creatures.description` and `creatures.contributions`)
   - `20250101000020_creature_i18n.sql` (Phase 8: `creatures.source_locale`, `creatures.i18n` and the translation retry counters; run `npm run seed` afterwards to store the Spanish texts of the seed creatures)
   - `20250101000021_association_stats.sql` (Phase 8: `creatures.voted_at` with its trigger, and `association_activity()` for the association profile numbers; until it runs, the profile page shows each creature once in its current status and no answer times)

   **Apply migrations before deploying code that depends on them.** If the code ships first, queries fail on columns that do not exist yet. For example, the missing `creatures.description` column broke the creatures pages.

   With the Supabase CLI: `supabase link --project-ref <your-ref>` then `supabase db push`. Without it, paste each file into the SQL editor and run them in the order above.
5. (Phase 3) Create the invite codes file. It is gitignored, so real codes are never committed:

   ```bash
   cp data/invite-codes.example.json data/invite-codes.local.json
   ```

   Edit `data/invite-codes.local.json` and replace the placeholder values with your own codes, keyed by association id. The seed script stores only a hash of each code in `association_invites`. If the file is missing, the seed script skips invites.
6. Load the data:

   ```bash
   npm run seed
   ```

7. Start the app:

   ```bash
   npm run dev
   ```

## Phase 3: association authors and stitching

Flow overview:

1. Students vote on creatures (Phase 2). Votes drive a creature's status.
2. An association author signs in at `/author/sign-in` with email and password.
3. The author links their account to an association by entering that association's invite code. This calls `link_author`, which checks the code against the stored hash.
4. The panel at `/author` lists the creatures relevant to the association (via `author_panel_states`). The author accepts or declines each one (`respond_to_creature`).
5. Each response recomputes the creature's status (`recompute_creature_status`). When the required associations have accepted, the creature is stitched and comes alive.
6. Notifications are created for the related events and shown in the app.

### Creating demo authors

1. In the Supabase dashboard, go to **Authentication → Users → Add user** and create a user with an email and password (check "Auto confirm user").
2. Run the app and open `/author/sign-in`. Sign in with that email and password.
3. On `/author`, enter the invite code for the association from your `data/invite-codes.local.json` to link the account to it.
4. Repeat with other users and associations as needed.

Use throwaway credentials for demos. Never commit real passwords, invite codes or keys.

## Phase 4: student lab (AWS Bedrock)

The `/lab` page lets a student combine associations and a degree with a short topic. The server asks a Bedrock model to write the creature. All AWS calls happen in the `/api/lab` route handler, so the keys never reach the browser.

### Environment variables

Set these in `.env.local` (see `.env.example`). They are server only.

| Variable | Purpose |
| --- | --- |
| `AWS_REGION` | Region where Bedrock model access is enabled (for example `us-east-1`). |
| `AWS_ACCESS_KEY_ID` | Access key of the IAM user below. |
| `AWS_SECRET_ACCESS_KEY` | Secret key of the IAM user below. |
| `LAB_MODEL_ID` | Main model. Defaults to `us.amazon.nova-2-lite-v1:0`. The older name `BEDROCK_MODEL_ID` is still read if this is empty. |
| `LAB_FALLBACK_MODEL_ID` | Fallback model, called only if the main model fails twice. Defaults to `amazon.nova-pro-v1:0`. The older name `BEDROCK_FALLBACK_MODEL_ID` is still read if this is empty. |
| `LAB_DAILY_LIMIT` | Lab attempts per student per day. Whole number, 1 or more. Defaults to `10`. |
| `LAB_JUDGE_DAILY_LIMIT` | Lab attempts per judge per day (requests that carry `JUDGE_ACCESS_CODE`). Whole number, 1 or more. Defaults to `30`. |
| `DAILY_GLOBAL_CAP` | Maximum lab attempts per day across all users, judges included. Whole number; `0` closes the lab. Defaults to `200`. |
| `JUDGE_ACCESS_CODE` | Optional. A long random string that unlocks the judge tier. Leave empty to disable judge mode. Never prefix it with `NEXT_PUBLIC_`. |
| `SUPABASE_SERVICE_ROLE_KEY` | Used by the lab route to count and write `lab_attempts`. Server only. |

### AWS setup

1. In the AWS console, open **Amazon Bedrock → Model access** (in the region you set in `AWS_REGION`) and request access to the model you chose. Wait until it shows **Access granted**.
2. Create an IAM user for the app with no console access and this policy. Replace the region, account id and model id. If you use an inference profile, also allow the foundation models it routes to.

   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Effect": "Allow",
         "Action": ["bedrock:InvokeModel"],
         "Resource": [
           "arn:aws:bedrock:<region>::foundation-model/<model-id>"
         ]
       }
     ]
   }
   ```

   The app calls the model through the Converse API, which is authorized by `bedrock:InvokeModel`. Add `bedrock:Converse` only if your account's IAM reference lists it. Do not grant `bedrock:*` or `Resource: "*"`.
3. Create an access key for that user and put it in `.env.local`.
4. Apply the fourth migration, `20250101000004_student_lab.sql` (listed in the Supabase setup above).

For the production IAM policy and the Vercel deploy steps, see `deploy/iam-policy.json` and `docs/DEPLOY.md`.

### Budget alert

Set this up before sharing the app:

1. Open **Billing and Cost Management → Budgets → Create budget**.
2. Choose a **Cost budget** with a small monthly amount (for example 5 USD).
3. Add alerts at 50% and 100% of actual spend, and one at 100% forecasted, sent to your email.

A budget alert only notifies you, it does not stop spending. The limits below are the actual protection.

### Models

The lab calls the main model first (`LAB_MODEL_ID`, default **Amazon Nova 2 Lite**, `us.amazon.nova-2-lite-v1:0`) through the Converse API in `us-east-1`, with `maxTokens` 800 and temperature 0.4. If the call fails or the answer is not valid JSON, it retries the main model once. Only if the retry also fails does it call the fallback (`LAB_FALLBACK_MODEL_ID`, default **Amazon Nova Pro**, `amazon.nova-pro-v1:0`). Each attempt times out after 20 s. If all three attempts fail, the lab shows an error banner and offers demo mode. The code is in `lib/bedrock.ts`.

### Limits

Three limits apply to lab attempts, all checked on the server before the model is called:

| Limit | Value |
| --- | --- |
| Student tier (default), per user per day | `LAB_DAILY_LIMIT` (default 10) |
| Judge tier (request carries the `JUDGE_ACCESS_CODE`), per user per day | `LAB_JUDGE_DAILY_LIMIT` (default 30) |
| Global cap, all users and tiers together, per day | `DAILY_GLOBAL_CAP` (default 200) |

- The values are read on the server through `lib/env.ts` (`parsePositiveInt`). Missing or invalid values (empty, not a whole number, negative, decimal, or 0 for the per-user limits) fall back to the default. Surrounding spaces are ignored.
- The lab shows the attempts left today and the daily limit for the visitor's tier.
- The day is the Europe/Madrid calendar day, so counters reset at Madrid midnight.
- The global cap also stops judges.
- Every attempt that reaches the model counts, including rejected and failed ones.
- After recording an attempt the server counts again, so parallel requests cannot go past a limit together. A request caught this way is refused with the limit banner and does not use an attempt.
- Topics with offensive words are refused before the model is called and do not use an attempt. 3 rejected inputs within 10 minutes cause a temporary block.
- Creatures with 3 reports are hidden.

### Judge mode

Set `JUDGE_ACCESS_CODE` on the server. A judge types the code in the lab page. The browser sends it in the `x-judge-code` header and the server compares it in constant time (SHA-256 of both values, then `timingSafeEqual`). The configured code is never sent to the browser. Once accepted, the typed code is remembered in `sessionStorage` for that tab only.

### Lab errors and banner

The lab always shows a themed banner (`app/components/LabBanner.tsx`, copy in `lib/copy.ts`). Errors are typed (`lib/lab-errors.ts`) and the API returns them as `{ ok: false, code, message }`:

| Code | When | Banner offers |
| --- | --- | --- |
| `model_unavailable` | Bedrock errors, timeouts or missing credentials after all three attempts | Retry, demo mode |
| `rate_limited` | Every attempt throttled by Bedrock, or the short block after repeated rejected inputs | Retry, demo mode |
| `invalid_output` | Every attempt returned output that fails the schema | Retry |
| `input_rejected` | Offensive words or a model refusal | Rephrase |
| `limit_reached` | Daily user limit or global cap | Demo mode |

Without an error the banner shows a status: the lab is open, stitching, or "It's alive!" after a save. Provider messages and stack traces never reach the browser.

### Demo mode

When the model can't answer (`model_unavailable`, `rate_limited`) or the limit is reached (`limit_reached`), the API response includes a pre-generated creature from `data/demo-creatures.json` and the lab shows it at once with a visible **Demo** tag; **Show another example** picks another one. The demo creatures use only the fictional associations from `data/associations.json`. Demo mode never calls AWS and never writes to the database.

## Development

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # vitest
npx tsc --noEmit
npm run lint
npm run build
```

This project uses a recent Next.js version with breaking changes. Read the guides in `node_modules/next/dist/docs/` before changing Next.js code.

## Deploy

Vercel, function region `iad1`. Follow [`docs/DEPLOY.md`](docs/DEPLOY.md) for IAM, Supabase, environment variables, the keep-alive workflow, and a phone run-through checklist.

## Observability

The target is main content visible in under 1.5 s on a warm load. Baseline and final timings, and how they were measured (`scripts/perf-measure.mjs`), are in [`docs/perf-notes.md`](docs/perf-notes.md). Vercel Analytics and Speed Insights are loaded in `app/layout.tsx` and show real-visitor data in the Vercel project.

### Timing logs

`lib/timing.ts` times every Supabase request. The Supabase clients (`lib/supabase/server.ts`, `public.ts`, `admin.ts`) pass `timedFetch()` as their `fetch`, so no call site needs wrapping. Bedrock attempts in the lab are timed too. Each request writes one JSON line to stdout:

```json
{"event":"timing","label":"db.creatures.get","ms":42.7}
```

- `ms` is the duration, rounded to 0.1 ms. A failed request adds `"error":true`.
- `label` is built from the request path and method only. Filters, ids, keys and tokens are never logged.

| Label | Meaning |
| --- | --- |
| `db.<table>.<method>` | REST read or write, for example `db.creature_vote_totals.get` or `db.votes.post` |
| `rpc.<function>` | Postgres function call, for example `rpc.author_panel_states` |
| `auth.<endpoint>` | Supabase Auth call, for example `auth.user` |
| `bedrock.main`, `bedrock.retry`, `bedrock.fallback` | One lab model attempt |

Where to read them:

- Locally: the terminal running `npm run dev` or `npx next start`. To keep only timing lines: `npx next start | grep '"event":"timing"'`. Add `| grep 'db.creatures'` (or any label) to narrow further.
- On Vercel: project → **Logs** (runtime logs), then type `"event":"timing"` or a label such as `db.creatures.get` in the search box. From the CLI: `vercel logs <deployment-url>`.

Pages stream their HTML, so the headers leave before any query finishes and pages only get the log lines. Route Handlers wrapped in `withServerTiming` (`/api/health`, `/api/lab`, `/api/creatures/[creatureId]/report`) also return a `Server-Timing` header with one entry per request plus `total`, for example `db.creatures.head;dur=38.2, db.creature_vote_totals.get;dur=41.0, total;dur=45.9`. To see it:

- Browser DevTools → **Network** → select the request → **Timing** tab (Chrome shows it under "Server Timing").
- `curl -sI https://<your-app>.vercel.app/api/health | grep -i server-timing`

When the summed `ms` of a page is much larger than its total time, the queries already run in parallel. A single slow label usually means a missing index or an expensive RLS policy; check it with the advisor below.

### Supabase Performance Advisor

In the Supabase dashboard, open **Advisors → Performance Advisor** (the **Security Advisor** sits next to it; check both after every migration). It lists deterministic checks, each with a "how to resolve" link. The ones that matter for this app:

- **Unindexed foreign keys**: a foreign key column with no index. `supabase/migrations/20250101000007_indexes.sql` adds the missing ones (`lab_attempts.user_id`, `creature_reports.user_id`) and lists which columns earlier migrations already cover.
- **Auth RLS initialization plan**: an RLS policy calls `auth.uid()` once per row. Writing it as `(select auth.uid())` makes Postgres evaluate it once per query.
- **Multiple permissive policies** and **duplicate index**: extra work on every query or write.
- **Unused index**: expected for a while on a small demo database. Do not drop an index from the migration only because of this warning.

For individual slow queries, open the **Query Performance** report in the dashboard: sort by total or mean time, select a query, and its **Indexes** tab suggests an index (index_advisor). Confirm any new index with `EXPLAIN` in the SQL editor, as shown at the end of the indexes migration, and add it as a new migration rather than in the dashboard. Findings can be intentional, so check them against the schema and RLS rules before changing anything.

### Keep-alive

`.github/workflows/keepalive.yml` runs once a day (and on demand). It loads the home page and calls `GET /api/health`, which reads two Supabase sources (`creatures` and `creature_vote_totals`) and never calls Bedrock, so the free Supabase project is not paused. It needs the repository variable `SITE_URL`. Any non-2xx answer, timeout or body without `"ok": true` fails the run, and GitHub emails the owner. Setup and the forced-failure test are in [`docs/DEPLOY.md` section 6](docs/DEPLOY.md#6-keep-alive-and-uptime-monitor).

## License

MIT. See [LICENSE](LICENSE).
