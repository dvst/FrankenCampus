# Colour contrast (Phase 6, requirement 7.5)

All colours are CSS variables in `app/globals.css`. `lib/theme-contrast.test.ts` reads them from the stylesheet and fails if any pair below drops under 4.5:1 (`npm test`). Ratios use the WCAG 2.x relative-luminance formula (`lib/contrast.ts`).

Association badges compute black or white text from the association colour (`AssociationBadge.tsx`). The same test checks every colour in `data/associations.json` against the better of the two.

Disabled controls (opacity 0.6 to 0.7) are exempt under WCAG 1.4.3 and are not listed.

| Text | Background | Ratio | Used in |
|---|---|---|---|
| `--fg` #f5f1e8 | `--bg` #1f1838 | 14.95:1 | body text, headings, top bar links |
| `--fg` #f5f1e8 | `--surface` #2c2250 | 12.83:1 | cards, panels, banners, inputs, credits card |
| `--fg` #f5f1e8 | `--surface-2` #3a2e66 | 10.57:1 | tooltips, dismiss/close buttons |
| `--fg` #f5f1e8 | `--info-bg` #1b2a55 | 12.35:1 | celebration message, info banner |
| `--fg` #f5f1e8 | `--success-bg` #133524 | 11.92:1 | success banner |
| `--fg` #f5f1e8 | `--warn-bg` #3d2610 | 12.56:1 | warning banner |
| `--muted` #c9c1de | `--bg` #1f1838 | 9.76:1 | meta lines, footer, breadcrumbs, upcoming stepper stage |
| `--muted` #c9c1de | `--surface` #2c2250 | 8.38:1 | card meta, disabled actions, notification time |
| `--muted` #c9c1de | `--surface-2` #3a2e66 | 6.90:1 | proposed status pill |
| `--acid` #b6ff3b | `--bg` #1f1838 | 13.93:1 | active nav link, brand |
| `--acid` #b6ff3b | `--surface` #2c2250 | 11.96:1 | author role badge, next-step heading |
| `--on-accent` #07050d | `--acid` #b6ff3b | 16.74:1 | primary buttons, demo tag, stitch action |
| `--on-accent` #07050d | `--orange` #ff9a3d | 9.59:1 | `.comic-button-orange`, `.comic-badge-orange` |
| `--on-accent` #07050d | `--purple` #c18bff | 8.11:1 | `.comic-button-purple`, `.comic-badge` |
| `--on-accent` #07050d | `--pink` #ff5fae | 7.24:1 | `.comic-button-pink`, `.comic-badge-pink` |
| `--on-accent` #07050d | `--success` #7dff9c | 16.07:1 | stepper check mark |
| `--orange` #ff9a3d | `--bg` #1f1838 | 7.98:1 | orange accents on the page |
| `--orange` #ff9a3d | `--surface` #2c2250 | 6.85:1 | state message accents |
| `--orange` #ff9a3d | `--warn-bg` #3d2610 | 6.70:1 | stitching pill, warning banner title |
| `--purple` #c18bff | `--bg` #1f1838 | 6.75:1 | purple accents on the page |
| `--purple` #c18bff | `--surface` #2c2250 | 5.79:1 | purple accents on cards |
| `--pink` #ff5fae | `--bg` #1f1838 | 6.02:1 | pink accents on the page |
| `--pink` #ff5fae | `--surface` #2c2250 | 5.17:1 | pink accents on cards |
| `--danger` #ff8f8f | `--bg` #1f1838 | 7.69:1 | inline errors on the page |
| `--danger` #ff8f8f | `--surface` #2c2250 | 6.60:1 | error banner title, form errors on cards |
| `--success` #7dff9c | `--bg` #1f1838 | 13.37:1 | done stepper stage, accepted state |
| `--success` #7dff9c | `--surface` #2c2250 | 11.47:1 | accepted state on cards |
| `--success` #7dff9c | `--success-bg` #133524 | 10.66:1 | alive pill, success banner title |
| `--info` #94bfff | `--bg` #1f1838 | 8.95:1 | current stepper label |
| `--info` #94bfff | `--surface` #2c2250 | 7.68:1 | info text on cards |
| `--info` #94bfff | `--info-bg` #1b2a55 | 7.39:1 | voted pill, student role badge, voted button |
| `--on-danger-solid` #ffffff | `--danger-solid` #c62828 | 5.62:1 | notification count badge |

The lowest pair is `--pink` on `--surface` at 5.17:1.

Outlines (`--ink` #07050d) and offset shadows are decorative frames, not text, so they are outside the 4.5:1 rule. Buttons and inputs keep a visible boundary through their saturated fill or a `--border-strong` border.
