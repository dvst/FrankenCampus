This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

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
| `BEDROCK_MODEL_ID` | Model id or inference profile id to call (for example the id shown in the Bedrock console). |
| `DAILY_GLOBAL_CAP` | Maximum lab attempts per day across all users. Defaults to `100`. |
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

### Budget alert

Set this up before sharing the app:

1. Open **Billing and Cost Management → Budgets → Create budget**.
2. Choose a **Cost budget** with a small monthly amount (for example 5 USD).
3. Add alerts at 50% and 100% of actual spend, and one at 100% forecasted, sent to your email.

A budget alert only notifies you, it does not stop spending. The limits below are the actual protection.

### Limits

- Per user: 3 attempts per day. The day is the Europe/Madrid calendar day, so it resets at Madrid midnight.
- Global: `DAILY_GLOBAL_CAP` attempts per day across all users.
- Every attempt counts, including rejected and failed ones. Offensive topics are rejected before the model is called and do not use an attempt.
- Creatures with 3 reports are hidden.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
