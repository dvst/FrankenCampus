# Requirements: credits widget and celebration messages

## Introduction

A small floating button shows the creator's signature and links on every page, and a gentle animation invites people to open it. Short celebration messages invite users to follow or support the project at moments of success. Both are invitations, never conditions for using the app.

## Glossary

- **Credits widget**: the floating button and its card.
- **Credits config**: `lib/credits.config.ts`, the single source for text and URLs.
- **Celebration message**: a dismissible status message shown after a success.

## Requirements

### Requirement 1: Signature and links

1. THE app SHALL show the signature "Designed, developed and directed by javitech.co", with `javitech.co` linked.
2. THE app SHALL link LinkedIn (`https://www.linkedin.com/in/javierperezp`), AWS Builder Center (`https://builder.aws.com/community/@javitech`) and GitHub (`https://github.com/dvst/FrankenCampus`).
3. THE app SHALL NOT link X, Instagram or YouTube.
4. Every URL SHALL come from the credits config; no other file SHALL hard-code them.
5. External links SHALL open in a new tab with `rel="noopener noreferrer"`.

### Requirement 2: Floating button

1. THE button SHALL be fixed bottom-right on every page, respecting the safe-area inset, and below any modal.
2. At 360 px wide it SHALL NOT cover a primary button.
3. Its accessible name SHALL be "About the creator and links".
4. It SHALL be operable by keyboard: Tab to reach, Enter or Space to open, Escape to close.

### Requirement 3: Card behaviour

1. WHEN opened, focus SHALL move into the card; WHEN closed, focus SHALL return to the button.
2. A click outside the card or on its close button SHALL close it.

### Requirement 4: Attention animation

1. THE animation SHALL first fire 60 seconds after the session starts, repeat every 60 seconds, and last 2 seconds.
2. THE animation SHALL use CSS keyframes only.
3. THE animation SHALL stop for the rest of the session once the card has been opened.
4. THE animation SHALL NOT run with `prefers-reduced-motion: reduce`, while the tab is hidden, or while a text field has focus.

### Requirement 5: Celebration messages

1. Celebration messages SHALL appear at most once per session, tracked in `sessionStorage` inside try/catch with an in-memory fallback.
2. THE messages SHALL NOT appear on error states, demo mode, or when the lab reports the model is unavailable.
3. Each message SHALL be dismissible, hide itself after 10 seconds (paused on hover or focus), use `role="status"`, and never take focus.
4. Messages SHALL appear at: a creature becoming alive (GitHub star), a proposal approved and being built (AWS Builder Center), and a stitched creature saved (GitHub star).
5. No feature, vote or creature SHALL depend on clicking a message.

### Requirement 6: Performance and privacy

1. THE widget SHALL add no network requests, external scripts, fonts or images.
2. THE text contrast SHALL be at least 4.5:1.
