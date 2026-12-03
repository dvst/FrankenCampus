# Phase 6 spec package

Unzip at the root of the FrankenCampus repo (keep the folder structure):

- `.kiro/specs/phase-6-ux-speed-polish/` requirements.md, design.md, tasks.md
- `.kiro/steering/frankencampus-rules.md` always-on project rules
- `.kiro/hooks/forbidden-check.kiro.hook` runs the forbidden-terms check after edits
- `data/associations.json` the 15 fictional associations
- `docs/qa-checklist.md`, `docs/known-issues.md`
- `scripts/check-forbidden.mjs`

Add `scripts/forbidden-terms.txt` yourself (real names, one per line, `#` for comments); it is git-ignored. Do not commit it. In CI, pass the same list through the `FORBIDDEN_TERMS` secret (one term per line) instead. The check exits with code 2 when neither source is supplied.

In Kiro: open the spec, choose Claude Opus 5.5, and start with task 1. Do not delete this README until you have read it; it is not needed in the repo.
