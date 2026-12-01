# Requirements: Phase 1 - Navigable skeleton

## Introduction
FrankenCampus shows students "creatures": mini-projects that stitch a course topic
with 2-3 fictional student associations. Phase 1 delivers a navigable app with
static data only. No database, no authentication, no AI.

## Requirement 1: Degree picker
User story: As a student, I want to pick my degree so that I see creatures relevant to my studies.
1. WHEN the user opens the home page THEN the system SHALL list all seeded degrees with name and campus.
2. WHEN the user selects a degree THEN the system SHALL navigate to that degree's creature feed.

## Requirement 2: Creature feed
User story: As a student, I want to browse creatures linked to my degree so that I find activities I would join.
1. WHEN the feed loads THEN the system SHALL show every creature linked to the selected degree.
2. Each creature card SHALL show title, format, course topic, association badges, vote count and status.
3. WHEN no creatures exist for a degree THEN the system SHALL show a friendly empty state.

## Requirement 3: Creature detail
User story: As a student, I want to open a creature so that I understand what it proposes.
1. WHEN the user opens a creature THEN the system SHALL show its summary, course topic, format, status and each stitched association with its theme.
2. WHEN the creature id does not exist THEN the system SHALL show a not-found page.

## Requirement 4: Fictional associations
User story: As the project owner, I want only fictional association names shown so that no real organization is represented without permission.
1. The system SHALL display only the fictional display name of each association.
2. Each association badge SHALL be a circle with the initials of its display name on its own color.
3. The footer SHALL state: "Associations shown are fictional and inspired by university student life."