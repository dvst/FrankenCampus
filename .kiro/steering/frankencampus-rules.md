---
inclusion: always
---
# FrankenCampus project rules

- Hackathon: Kiroween 2026, Frankenstein category. Deadline Friday Dec 4, 23:00 Spain. The app must stay free and working until Jan 29, 2027.
- Never commit secrets, invite codes, the judge code or real association names. Use only the fictional names in `data/associations.json`.
- LLM provider: Amazon Bedrock only (Converse API, us-east-1). Main `us.amazon.nova-2-lite-v1:0`, fallback `amazon.nova-pro-v1:0`. No other provider.
- Keep guardrails, RLS, limits and demo mode working; never weaken them to make a task easier.
- Accessibility: keyboard operable, contrast ≥ 4.5:1, respect `prefers-reduced-motion`.
- If a task needs a terminal command you cannot run, say so in the chat instead of waiting silently.
- User-facing text is in English.
- Run `npm run build` and `node scripts/check-forbidden.mjs` before marking a task done.
