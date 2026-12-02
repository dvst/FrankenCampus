# Design: Phase 5 (pixel creatures, Halloween theme, deploy)

## Overview

Three pieces change: the model layer (`lib/bedrock.ts`), the lab route (`app/api/lab/route.ts`) and the presentation (sprites, theme, states). The validations in `lib/lab.ts` and the data model from earlier phases stay the same.

## Lab on Bedrock

- Models: main `amazon.nova-pro-v1:0`, fallback `us.amazon.nova-2-lite-v1:0`, both through the Converse API, with ids in environment variables.
- Call order: main model; one retry on throttling, timeout or invalid JSON; then the fallback once; then a typed error.
- Typed errors: `model_unavailable`, `rate_limited`, `invalid_output`, `input_rejected`, `limit_reached`. Each maps to one message in the states table.
- JSON: request JSON in the system prompt only. Keep strict validation; on failure use the retry path. Never persist unvalidated output.
- Rejected field: the model sets `rejected: true` for harmful or off-topic input.

## Limits

| Tier | Daily limit | Identified by |
| --- | --- | --- |
| Friends | 3 creatures | anonymous user id |
| Judges | 30 creatures, blocked earlier only on abusive patterns | `JUDGE_ACCESS_CODE` compared on the server |
| Everyone | `DAILY_GLOBAL_CAP` (200 during judging) | counter in Supabase |

AWS budgets only alert; the global cap and per-user limits are the real protection.

## Sprites

- `lib/sprite.ts` holds pure functions: FNV-1a hash of the id, a seeded random generator, and grid building.
- Grid: 12 by 12. Generate the left 6 columns and mirror them.
- Body mask from the seed, two eyes at fixed positions, optional extras (horns, antennae, stitches) chosen by seed.
- Colours: one per association, from a fixed palette keyed by association id, with an outline in the theme's dark colour.
- Rendering: canvas or SVG at logical size, scaled with `image-rendering: pixelated`. 64 px in lists, 160 px on the detail page.
- Component `CreatureSprite` takes `id` and `associationIds`.

## Theme and states

- CSS variables on `:root`: near-black background, acid green for primary actions, orange for highlights and warnings.
- Alive animation: flicker and rise of about 1.5 s; reduced motion fades in.
- States table:

| State | Message |
| --- | --- |
| Empty list | Invitation to propose the first creature |
| Loading | Skeleton cards |
| Lab thinking | "Stitching your creature..." with cancel |
| Lab error | Banner naming Amazon Bedrock, Retry, Try demo mode |
| Limit reached | "The lab is resting for today", reset time in Europe/Madrid, demo mode |
| Rejected input | Kind refusal asking to rephrase |
| Network error | "The graveyard is unreachable", Retry |

## Deployment

- Vercel Hobby, function region `iad1`, next to Supabase East US and Bedrock `us-east-1`.
- Server-only variables: `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `BEDROCK_MODEL_ID`, `BEDROCK_FALLBACK_MODEL_ID`, `SUPABASE_SERVICE_ROLE_KEY`, `JUDGE_ACCESS_CODE`, `DAILY_GLOBAL_CAP`.
- IAM: dedicated user, `bedrock:InvokeModel` and `bedrock:InvokeModelWithResponseStream` on the two models, including the inference profile ARN and the foundation-model ARNs. No console access.

## Keep-alive

- GitHub Actions workflow with several cron schedules at different hours, run every three to four days, with a short random delay.
- Each run reads something small in rotation: creature count, degrees, associations.
- The run fails on a Supabase error, so GitHub notifies the owner.
- From December 16, consider Supabase Pro to remove the pause risk entirely.
