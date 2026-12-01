# Requirements: Phase 2 - Supabase data and votes

## Introduction
Phase 1 read static JSON files. Phase 2 stores the data in Supabase (Postgres),
reads it from there, and lets students vote on creatures. The JSON files remain
only as the source for the seed script.

## Requirement 1: Data stored in Supabase
User story: As the project owner, I want all content in a database so that it can change without redeploying.
1. The system SHALL store associations, degrees, courses, creatures and their relationships in Supabase.
2. WHEN any page loads THEN the system SHALL read its data from Supabase, not from the JSON files.
3. WHEN the seed script runs THEN it SHALL load the content of /data into the database.
4. Running the seed script more than once SHALL NOT create duplicates.
5. Before inserting, the seed script SHALL validate that every creature references existing associations and degrees and has 2 or 3 associations, and it SHALL abort with a clear error otherwise.

## Requirement 2: Anonymous sessions
User story: As a visitor, I want to vote without creating an account so that I can try the app in seconds.
1. WHEN a visitor opens the app without a session THEN the system SHALL create an anonymous session automatically.
2. WHEN the visitor reloads the page THEN the system SHALL keep the same session.

## Requirement 3: Voting
User story: As a student, I want to upvote creatures I would attend so that associations see what I want.
1. WHEN a user clicks the vote button on a creature they have not voted for THEN the system SHALL record one vote and increase the count by one.
2. WHEN a user clicks the button on a creature they already voted for THEN the system SHALL remove that vote and decrease the count by one.
3. A user SHALL have at most one vote per creature, enforced by the database and not only by the interface.
4. A visitor without a session SHALL NOT be able to vote.

## Requirement 4: Vote display
User story: As a student, I want to see the vote total and whether I already voted.
1. Every creature card and the detail page SHALL show the total vote count and whether the current user voted.
2. WHEN the user votes or removes a vote THEN the interface SHALL update the count immediately.
3. IF the vote request fails THEN the system SHALL revert the interface and show a short error message.
4. The system SHALL NOT reveal which users voted for a creature.

## Requirement 5: Status progression
User story: As an association, I want a creature to wake up when students show enough interest.
1. The system SHALL read the vote threshold from a setting in the database, with a default of 5.
2. WHEN a creature with status "proposed" reaches the threshold THEN the system SHALL change its status to "voted".
3. WHEN a creature with status "voted" falls below the threshold THEN the system SHALL change its status back to "proposed".
4. Votes SHALL NEVER change a creature whose status is "stitching" or "alive".
5. The creature card SHALL show progress toward the threshold, for example "3 of 5 votes to wake it up", while the status is "proposed".

## Requirement 6: Security
1. Row Level Security SHALL be enabled on every table.
2. Associations, degrees, courses and creatures SHALL be readable by everyone and writable only by the service role.
3. A user SHALL be able to read, insert and delete only their own votes, and SHALL NOT be able to update votes.
4. The service role key SHALL be used only by the seed script and SHALL NOT be bundled into browser code.
5. Secrets SHALL NOT be committed. The repository SHALL include .env.example with variable names and no values.