# Design: Phase 1 - Navigable skeleton

## Stack
Next.js (App Router) with TypeScript. Plain CSS modules or Tailwind. Data read from
local JSON files at build time.

## Routes
- /                      degree picker
- /degrees/[degreeId]    creature feed for a degree
- /creatures/[creatureId] creature detail

## Data files (/data)
- associations.json
- degrees.json
- creatures.json

## Types
Association { id, displayName, theme, campus, color }
Degree { id, name, campus, courses: Course[] }
Course { id, name, topics: string[] }
Creature { id, title, summary, format, topic, degreeIds: string[],
           associationIds: string[], votes: number,
           status: "proposed" | "voted" | "stitching" | "alive" }

format is one of: workshop, hackathon, mock-trial, talk.

## Components
- DegreeCard
- CreatureCard
- AssociationBadge (initials in a colored circle)
- StatusPill
- Footer with the fictional-associations notice

## Data rules
- Every associationId in a creature must exist in associations.json.
- Every degreeId in a creature must exist in degrees.json.
- A creature has 2 or 3 associations.