# Deploy checklist (Vercel, region iad1)

Repo side is ready: `vercel.json` pins the function region to `iad1`, `app/api/lab/route.ts` exports `maxDuration = 60`, and `deploy/iam-policy.json` holds the IAM policy. Everything below is done by hand.

## 1. AWS IAM (least privilege)

1. Bedrock console, region `us-east-1`, **Model access**: confirm access is granted for Nova Pro and Nova 2 Lite.
2. IAM, create a user with no console access and no other policies.
3. Attach `deploy/iam-policy.json` as an inline policy. Replace `REPLACE_WITH_ACCOUNT_ID` with your 12-digit account id.
   - It allows only `bedrock:InvokeModel` and `bedrock:InvokeModelWithResponseStream`, on the Nova Pro model and on the Nova 2 Lite inference profile plus the foundation models it routes to.
   - The `us.` profile routes to several US regions. If the lab returns `AccessDenied` for the fallback, read the region named in the error and add that `foundation-model` ARN.
4. Create an access key for that user. Copy it straight into Vercel (step 3). Do not commit it.
5. Set the AWS budget alert (see README, "Budget alert").

## 2. Supabase

1. Enable anonymous sign-ins (Authentication, Sign In / Providers).
2. Apply every file in `supabase/migrations`, in order, in the SQL editor or with `supabase db push`:
   - `20250101000000_create_tables.sql`
   - `20250101000001_rls_votes_trigger.sql`
   - `20250101000002_associations_stitching.sql`
   - `20250101000003_author_panel_states.sql`
   - `20250101000004_student_lab.sql`
   - `20250101000005_lab_rejections.sql` (needed for the rejected-input temporary block, requirement 3.4)
   - `20250101000006_association_private.sql` (service-role-only table for the private association names, loaded by `npm run seed`)
   - `20250101000007_indexes.sql` (indexes for filtered and joined columns)
   - `20250101000008_association_ids.sql` (moves associations to the ids in `data/associations.json`)
   - `20250101000009_pair_rule.sql` (every new creature combines exactly 2 associations; older creatures are flagged legacy)
   - `20250101000010_creature_description.sql` (adds `creatures.description` and `creatures.contributions`)

   **Apply migrations before deploying code that depends on them.** Deploying first makes queries fail against columns that do not exist yet. For example, the missing `creatures.description` column broke the creatures pages. Run the new migrations, then deploy.
3. Seed data if the database is empty: `npm run seed` locally (uses the service role key from your `.env.local`).

## 3. Vercel environment variables

Project Settings, Environment Variables, scope Production (and Preview if used).

| Variable | Public? | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | yes, by design | Project URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes, by design | Publishable/anon key. |
| `SUPABASE_SERVICE_ROLE_KEY` | no | Server only. |
| `AWS_REGION` | no | `us-east-1`. |
| `AWS_ACCESS_KEY_ID` | no | From step 1. |
| `AWS_SECRET_ACCESS_KEY` | no | From step 1. Mark as Sensitive. |
| `LAB_MODEL_ID` | no | Main model. Optional; defaults to `us.amazon.nova-2-lite-v1:0`. |
| `LAB_FALLBACK_MODEL_ID` | no | Fallback model. Optional; defaults to `amazon.nova-pro-v1:0`. |
| `LAB_DAILY_LIMIT` | no | Attempts per student per day. Optional; defaults to `10`. |
| `LAB_JUDGE_DAILY_LIMIT` | no | Attempts per judge per day. Optional; defaults to `30`. |
| `DAILY_GLOBAL_CAP` | no | `200` during judging. `0` closes the lab. |
| `JUDGE_ACCESS_CODE` | no | Long random string. Leave empty to disable judge mode. |

Never add a `NEXT_PUBLIC_` prefix to any variable except the two Supabase ones above. The repo was checked: no secret uses that prefix.

> **Model order.** Main is `us.amazon.nova-2-lite-v1:0` and fallback is `amazon.nova-pro-v1:0`. The older names `BEDROCK_MODEL_ID` and `BEDROCK_FALLBACK_MODEL_ID` are still read when the `LAB_*` ones are empty, so if Vercel or `.env.local` still sets them, check they hold this order or remove them. The IAM policy allows both models.

## 4. Deploy

1. Import the GitHub repo in Vercel (or `vercel` from your machine). Framework preset: Next.js. No build overrides.
2. After the first deploy, open Project Settings, Functions, and confirm the region is Washington D.C. (`iad1`).
3. Redeploy after any env var change (variables apply to new deployments only).

## 5. Verify

1. Open the public URL in a **private window** (fresh anonymous user).
2. Browse a degree and an association, then create a creature in `/lab`. Confirm it saves and shows a creature drawing.
3. Confirm the browser network tab never shows AWS keys, the service role key or the judge code. Only the judge code you type is sent, in the `x-judge-code` header.
4. Optional: send an offensive topic and check the friendly refusal. Send a request with the judge code and check the higher limit.
5. Check Vercel function logs for `[bedrock] main model failed` lines. Occasional ones are normal (the fallback handles them).

## 6. Keep-alive and uptime monitor

Repo side: `.github/workflows/keepalive.yml` runs every day at 06:17 UTC and can also be started by hand. It loads the home page and then calls `GET /api/health`. `/api/health` reads two public Supabase sources in parallel with the anon key (the `creatures` row count and one row of the `creature_vote_totals` view, which reads `votes`) and never calls Bedrock. It answers 200 with `{"ok":true,...}` only when both reads succeed, or 503 with `{"ok":false,"failed":[...]}`. The workflow fails on any non-2xx answer, a timeout, or a body without `"ok": true`, and GitHub emails you about failed scheduled runs.

### 6.1 Set the site URL (no secret needed)

GitHub repo, Settings, Secrets and variables, Actions, tab **Variables**, New repository variable:

- Name: `SITE_URL`
- Value: your production URL, for example `https://your-app.vercel.app` (no path)

The URL is public, so a variable is enough. Scheduled workflows only run from the default branch, so merge the workflow there first.

### 6.2 Check it works, then force an error

1. Try the endpoint by hand: `curl -i https://your-app.vercel.app/api/health`. Expect `200` and `{"ok":true,"status":"ok",...}`.
2. GitHub, Actions, **Keep alive**, **Run workflow**. The run should finish green and print the JSON.
3. Force an error: change the variable `SITE_URL` to a wrong path or host, for example `https://your-app.vercel.app/nope` (the workflow then calls `/nope/`, a 404), and run the workflow again. The run must turn red. You can also delete the variable to see the "SITE_URL is not set" error.
4. Restore the real `SITE_URL` and run it once more to confirm green.
5. Optional, to see the 503 path: temporarily set a wrong `NEXT_PUBLIC_SUPABASE_URL` on a Vercel preview deployment and call its `/api/health`. Do not do this on production.

### 6.3 Uptime monitor (second alert)

Use any free monitor, for example UptimeRobot:

1. Create an account, add a new **HTTP(s)** monitor.
2. URL: `https://your-app.vercel.app/api/health`. Interval: 5 minutes (the free plan minimum). Keyword check is optional: `"status":"ok"`.
3. Add your email as the alert contact.
4. Check it: pause the Vercel project or point the monitor at `/api/health-x`, wait one interval, confirm the alert email, then restore it.

Because the monitor hits `/api/health` too, it also counts as Supabase activity.

## 7. Phone run-through checklist

Do this on a real phone, on mobile data (not your home Wi-Fi), in a private tab. Replace the URL with your production URL.

1. [ ] Open the site. The Halloween theme loads, text is readable, nothing overflows sideways.
2. [ ] Home page: creature cards show creature drawings. Rotate the phone; layout still works.
3. [ ] Open a degree page and a creature page. The status stepper and badges are readable.
4. [ ] Vote on a creature. The count changes. Reload; the vote is still there.
5. [ ] Open `/lab`. It shows "Attempts left today: 10 of 10" (or the configured `LAB_DAILY_LIMIT`) for a fresh visitor.
6. [ ] Pick associations, a degree and a topic. Create a creature. It saves and shows a creature drawing and a celebration message.
7. [ ] Create creatures until the limit message appears (`LAB_DAILY_LIMIT` attempts, 10 by default; set it to 2 temporarily to test quickly). The "lab is resting for today" banner shows, a demo creature with a **Demo** tag appears, **Show another example** works, and the counter does not change.
8. [ ] Enter the judge code in the lab page. The counter jumps to the judge limit (`LAB_JUDGE_DAILY_LIMIT`, 30 by default). A wrong code shows the invalid-code hint.
9. [ ] Offensive topic: send one. A friendly refusal appears and no attempt is used.
10. [ ] Report a creature (the ReportButton works, once per creature).
11. [ ] Turn on reduced motion in the phone's accessibility settings and reload. Animations stop.
12. [ ] Credits widget: links open LinkedIn, AWS Builder Center and GitHub.
13. [ ] Open `/api/health`. It shows `{"status":"ok",...}`.
14. [ ] `/author/sign-in`: sign in with a throwaway author and accept or decline one creature.
15. [ ] Last check: Vercel function logs show no AWS keys, and the GitHub Actions "Keep alive" run is green.
