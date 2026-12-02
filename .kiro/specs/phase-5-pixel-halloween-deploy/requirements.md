# Requirements: Phase 5 (pixel creatures, Halloween theme, deploy)

## Introduction

Phase 5 makes FrankenCampus ready for judges: the lab runs on Amazon Bedrock (Nova 2 Lite main, Nova Pro fallback), creatures get procedural pixel sprites, the Halloween theme and clear states are applied, and the app is deployed on Vercel with a keep-alive for Supabase. Nothing from the Anthropic API remains.

Priority order, cut from the bottom if time runs short: lab on Bedrock with fallback, banner and demo mode; sprites; theme and alive animation; states; credits widget (separate spec); deploy; keep-alive and uptime monitor.

## Glossary

- **Lab**: the route `app/api/lab/route.ts` that asks the model to stitch a creature.
- **Main model**: `BEDROCK_MODEL_ID`, default `amazon.nova-pro-v1:0`.
- **Fallback model**: `BEDROCK_FALLBACK_MODEL_ID`, default `us.amazon.nova-2-lite-v1:0`.
- **Sprite**: a symmetric pixel creature generated in the browser from a creature id.
- **Judge code**: a server-side access code, read from `JUDGE_ACCESS_CODE`.

## Requirements

### Requirement 1: Lab on Amazon Bedrock

**User Story:** As a student, I want the lab to stitch my creature with a model that works reliably, so that I can finish my creature.

1. THE Lab SHALL call Amazon Bedrock through the Converse API in `us-east-1`, reading model ids from server-side environment variables only.
2. IF the main model fails with throttling, timeout or invalid JSON, THEN THE Lab SHALL retry once, then try the fallback model once.
3. IF every attempt fails, THEN THE Lab SHALL return a typed `model_unavailable` error, and THE page SHALL show a banner naming Amazon Bedrock as unavailable, with a Retry button and a Try demo mode button.
4. THE Lab SHALL keep the existing guardrails: offensive-word filter, student text as delimited data, strict JSON schema, `associationIds` equal to the selection, `max_tokens` of 800 or less.
5. THE output schema SHALL include an optional `rejected` boolean; WHEN it is true, THE Lab SHALL show a friendly refusal and save nothing.
6. THE Lab SHALL never save unvalidated model output.

### Requirement 2: Demo mode

**User Story:** As a judge, I want to see a finished creature even when the model is down, so that the app never looks broken.

1. THE app SHALL offer demo mode with a small set of pre-generated creatures stored in the repository.
2. Demo mode SHALL NOT call Amazon Bedrock.
3. Demo creatures SHALL be labelled clearly as examples.

### Requirement 3: Three tiers of limits

**User Story:** As the project owner, I want friends to be limited and judges to have room, so that the app stays usable and cheap.

1. Friends SHALL be limited to 3 creatures per day per anonymous user.
2. A request carrying the correct `JUDGE_ACCESS_CODE` SHALL get 30 creatures per day, and the code SHALL be compared on the server only.
3. A global daily cap, `DAILY_GLOBAL_CAP` (200 during judging), SHALL apply to everyone.
4. Several rejected inputs in a short window SHALL cause a temporary block for that user.
5. WHEN a limit is reached, THE app SHALL show "The lab is resting for today" with the reset time in Europe/Madrid, and offer demo mode.

### Requirement 4: Procedural pixel sprites

**User Story:** As a student, I want my creature to look unique and stable, so that I recognise it on every visit.

1. Every creature SHALL show a sprite generated in the browser from its id, with no images and no AI-generated art.
2. THE same id SHALL always produce the same sprite on any device.
3. Sprites SHALL be symmetric, and different ids SHALL produce different grids.
4. The sprite SHALL use the colours of the stitched associations and one or two Halloween emojis.
5. THE `CreatureSprite` component SHALL have an `aria-label` naming the creature.

### Requirement 5: Halloween theme and states

**User Story:** As a judge, I want a coherent, readable look with clear messages, so that I understand every state.

1. THE app SHALL use a dark theme with acid green and orange, defined as CSS variables.
2. Association badges SHALL be circles with initials, without logos or real names.
3. WHEN a creature becomes alive, its sprite SHALL play a flicker and rise of about 1.5 s; with reduced motion it SHALL only fade in.
4. Text contrast SHALL be at least 4.5:1, and no state SHALL rely on colour alone.
5. Empty, loading, lab-thinking, lab-error, limit-reached, rejected-input and network-error states SHALL each show a themed message, never a raw error or a blank area.

### Requirement 6: Deployment and permissions

**User Story:** As the project owner, I want the app deployed with secrets kept on the server, so that nothing sensitive leaks.

1. THE app SHALL deploy on Vercel with the function region `iad1`.
2. THE lab route SHALL set `maxDuration`.
3. All secrets SHALL be server-only variables, with no `NEXT_PUBLIC_` prefix.
4. THE AWS credentials SHALL belong to a dedicated IAM user allowed only `bedrock:InvokeModel` and `bedrock:InvokeModelWithResponseStream` on the two models.
5. `.env.local` SHALL be ignored by Git, and `.env.example` SHALL contain names only.

### Requirement 7: Keep-alive

**User Story:** As the project owner, I want the Supabase project to stay active until judging ends, so that the demo never pauses.

1. A scheduled GitHub Actions workflow SHALL read different public data from Supabase every three to four days.
2. THE workflow SHALL fail visibly if Supabase returns an error.
3. An uptime monitor on the public URL SHALL be configured as a second alert.
