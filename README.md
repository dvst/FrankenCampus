# FrankenCampus

FrankenCampus is a campus app where students stitch together creatures that combine student associations and a degree. Students vote on creatures, association authors accept or decline them, and an accepted creature comes alive. A lab page asks an Amazon Bedrock model to write a new creature, and each creature gets a deterministic pixel sprite in a Halloween theme.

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
| `BEDROCK_MODEL_ID` | Main model. Defaults to `amazon.nova-pro-v1:0`. |
| `BEDROCK_FALLBACK_MODEL_ID` | Fallback model, tried once if the main model fails. Defaults to `us.amazon.nova-2-lite-v1:0`. |
| `DAILY_GLOBAL_CAP` | Maximum lab attempts per day across all users. Defaults to `100`. |
| `JUDGE_ACCESS_CODE` | Optional. A long random string that unlocks the judge tier. Leave empty to disable judge mode. Never prefix it with `NEXT_PUBLIC_`. |
| `SUPABASE_SERVICE_ROLE_KEY` | Used by the lab route to write `lab_attempts` and call `check_lab_limits`. Server only. |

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

The lab calls the main model first (`BEDROCK_MODEL_ID`, default **Amazon Nova Pro**, `amazon.nova-pro-v1:0`). If it fails after one retry, it calls the fallback (`BEDROCK_FALLBACK_MODEL_ID`, default **Amazon Nova 2 Lite**, `us.amazon.nova-2-lite-v1:0`). If both fail, the lab shows an error banner and offers demo mode.

### Limits

Three limits apply to lab attempts, all checked on the server before the model is called:

| Limit | Value |
| --- | --- |
| Friend tier (default), per user per day | 3 attempts |
| Judge tier (request carries the `JUDGE_ACCESS_CODE`), per user per day | 30 attempts |
| Global cap, all users and tiers together, per day | `DAILY_GLOBAL_CAP` (default 100) |

- The day is the Europe/Madrid calendar day, so counters reset at Madrid midnight.
- The global cap also stops judges.
- Every attempt that reaches the model counts, including rejected and failed ones.
- Topics with offensive words are refused before the model is called and do not use an attempt. 3 rejected inputs within 10 minutes cause a temporary block.
- Creatures with 3 reports are hidden.

### Judge mode

Set `JUDGE_ACCESS_CODE` on the server. A judge types the code in the lab page. The browser sends it in the `x-judge-code` header and the server compares it. The code is never sent to the browser.

### Demo mode

When Bedrock is unavailable or the daily limit is reached, the lab offers **Try demo mode**. It shows one of a few pre-written example creatures from `lib/demo-creatures.ts`. Demo mode never calls AWS and never writes to the database.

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

## License

MIT. See [LICENSE](LICENSE).
