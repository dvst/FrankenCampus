# QA: Phase 7

## Act as
- [ ] The selector is visible on desktop and inside the menu on mobile; the first-visit banner explains it.
- [ ] Switching to "Author · GHOUL" shows My association without any code or password.
- [ ] As Student, calling the accept action directly (or via an old tab) is refused.
- [ ] Votes and comments survive a role switch; "Reset my demo identity" starts fresh.

## Lab
- [ ] Submit stays off until a degree, exactly 2 associations and an idea are chosen.
- [ ] The result has a twist that is not a copy of the idea, plus "From your idea" and two contributions.
- [ ] Without the model, the demo vault still gives a twist.
- [ ] Offensive input is refused; limits still work.

## Comments
- [ ] A student posts a comment with 👍, 👎 or 💡; it shows an alias, never an email.
- [ ] The 6th comment in 10 minutes is refused with a clear message; offensive words are refused.
- [ ] Acting as author of one of the pair, "Post as next step" appears; the next step is pinned and shows the badge.
- [ ] Acting as author of an unrelated association, the option does not appear.
- [ ] An author of the pair can hide a comment; it disappears for everyone.
- [ ] Cards show the comment count.

## Associations and pickers
- [ ] /associations lists 15 cards; each profile shows about, what we do, who joins, what we bring and its creatures.
- [ ] Picker cards show the tagline and the ⓘ popover works with the keyboard.
- [ ] Author page is a grid of narrow cards with "To answer" selected.

## Transitions and themes
- [ ] Navigating fades the content while the top bar stays still; the creature art morphs from card to detail.
- [ ] With reduced motion, no animation; unsupported browsers navigate normally.
- [ ] Themes apply and survive reload; `node scripts/check-contrast.mjs` passes.
