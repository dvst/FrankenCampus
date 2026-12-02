# Design: credits widget and celebration messages

## Config file

`lib/credits.config.ts`:

```ts
export const credits = {
  signature: "Designed, developed and directed by",
  author: { name: "javitech.co", url: "https://javitech.co" },
  links: [
    { id: "linkedin", label: "LinkedIn", url: "https://www.linkedin.com/in/javierperezp" },
    { id: "builder", label: "AWS Builder Center", url: "https://builder.aws.com/community/@javitech" },
    { id: "github", label: "GitHub", url: "https://github.com/dvst/FrankenCampus" },
  ],
  animationIntervalMs: 60_000,
  animationDurationMs: 2_000,
} as const;
```

## Components

- `CreditsWidget`: the fixed button and the card. Renders the config only.
- `CelebrationMessage`: a props-driven component with `kind` (`alive`, `approved`, `saved`) and the matching link.
- `useOncePerSession(key)`: reads and writes `sessionStorage` in try/catch; falls back to a module-level variable.

## Behaviour

- The card is a `dialog`-style panel with focus trap, Escape to close, and focus return to the button.
- The animation is a CSS class toggled by a timer that starts 60 seconds after mount. The timer is cleared on card open, on hidden tab (`visibilitychange`), and when a text field is focused. Reduced motion disables the class entirely through a media query.
- Celebration messages are queued by the calling feature, shown only if `useOncePerSession` allows, and removed after 10 seconds or on dismiss.

## Tests

- Config test: every link in the config is absolute, `https`, and used by the widget.
- Keyboard test: Tab, Enter, Escape, focus return.
- Animation test: no class is applied under reduced motion or when the card is open.
- Session test: a second celebration in the same session is not rendered.
