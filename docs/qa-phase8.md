# QA: Phase 8

## Personas and top bar
- [ ] The top bar is one row (≤ 56 px) with logo, links, persona pill and menu.
- [ ] Act as lists one student per degree and one author per association.
- [ ] Acting as "Lucía · Law", the lab shows the Law chip and never asks for the degree.
- [ ] Choosing a theme closes the picker and focus returns to its button.
- [ ] The demo banner is a toast that stays dismissed.

## Comments
- [ ] A student comment shows the degree chip and an alias; an author comment shows the association badge and "<Association> team".
- [ ] The same visitor commenting as a student, then as two different authors, shows three different labels.

## Lab
- [ ] "Suggest" returns 3 suggestions with 3 different pairs, each with a richer topic, twist and contributions.
- [ ] Picking one publishes it; the counter drops by one only.
- [ ] "Choose the associations myself" still works.
- [ ] With `LAB_DAILY_LIMIT=2`, the third attempt is refused with the reset time.
- [ ] Without the model, the demo vault still returns 3 suggestions.

## Creature page
- [ ] Acting as an author of the pair on a Voted creature, Accept and Decline appear on the page; Accept moves it to Stitching in place.
- [ ] Authors of other associations and students see the answers but no buttons.
- [ ] Stitching creatures show the needle animation; Alive creatures breathe and blink; Proposed and Voted stay still.
- [ ] With reduced motion, nothing moves but the states are still clear.

## Language
- [ ] EN/ES switch changes every visible text, associations and degrees, and `<html lang>`.
- [ ] A creature created in Spanish also shows in English (and the reverse).

## Associations
- [ ] Search finds "drones", "debate", "Linux", "periodismo" and ignores accents; interest chips filter; the URL keeps the query.
- [ ] The profile page shows profile, activity chart, tabs and health; "Waiting for your answer" appears only when acting as its author.
- [ ] Degree chips with icon and colour appear on cards, detail, filters and the lab.
