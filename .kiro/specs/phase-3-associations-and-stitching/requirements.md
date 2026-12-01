# Requirements: Phase 3 - Association panel and stitching

## Introduction
Phase 2 let students vote. Phase 3 lets association authors respond. A creature
that reaches the vote threshold is offered to each association it is stitched from.
When every association accepts, the creature becomes "alive".

## Requirement 1: Author sign-in and membership
User story: As an association author, I want to sign in and manage my association so that I can respond to student demand.
1. WHEN an author signs in with email and password THEN the system SHALL establish an authenticated session.
2. An author SHALL belong to one or more associations through the association_authors table.
3. An anonymous user SHALL NOT be treated as an author under any circumstance.
4. WHEN an authenticated user without membership opens the author panel THEN the system SHALL show a message that they are not an author of any association.
5. An author SHALL link to an association by entering that association's invite code once. A wrong code SHALL show an error and create no membership.

## Requirement 2: Association panel
User story: As an association author, I want to see creatures that involve my association so that I can decide which ones to take on.
1. WHEN an author opens the panel THEN the system SHALL list the creatures that include any of their associations, with status and vote count.
2. The panel SHALL show, for each creature, the other associations involved and their response state.
3. The panel SHALL show only creatures from the author's own associations, never other associations' pending decisions.

## Requirement 3: Accept or decline a creature
User story: As an association author, I want to accept or decline a creature so that my association is committed or free.
1. WHEN an author accepts a creature for their association THEN the system SHALL record an acceptance for that association and that creature.
2. WHEN an author declines THEN the system SHALL record a decline and SHALL notify the other associations of that creature.
3. An author SHALL respond only for creatures whose status is "voted" or "stitching".
4. Each association SHALL have at most one response per creature. Changing it SHALL be allowed only before the creature is "alive".
5. An author SHALL NOT respond for an association they are not a member of, enforced by the database and not only by the interface.

## Requirement 4: Stitching and coming alive
User story: As a student, I want to see a creature come alive once the associations agree.
1. WHEN a voted creature receives its first acceptance THEN the system SHALL change its status to "stitching".
2. WHEN every association in the creature has accepted THEN the system SHALL change its status to "alive".
3. WHEN any association declines THEN the status SHALL return to "voted" and the acceptances SHALL be cleared.
4. A creature with status "alive" SHALL NOT change status again.
5. Status changes SHALL be made by the database, through a function or trigger, and not by the browser.

## Requirement 5: In-app notifications
User story: As a student or author, I want to be told about changes so that I do not have to check the app constantly.
1. WHEN a creature changes status THEN the system SHALL create a notification for each user who voted for it.
2. WHEN an association is asked to respond to a voted creature THEN the system SHALL create a notification for that association's authors.
3. The app SHALL show an unread count and a list of notifications for the signed-in user.
4. Opening the list SHALL mark the notifications as read.
5. Users SHALL see only their own notifications.

## Requirement 6: Security
1. Row Level Security SHALL be enabled on association_authors, association_invites, association_responses and notifications.
2. association_invites SHALL NOT be readable by any client. Only the linking function, running on the server, SHALL check codes.
3. An author SHALL be able to read and write responses only for their own associations.
4. Anonymous users SHALL NOT be able to read the author panel data or write responses.
5. The service role key SHALL NOT be used in any browser code.
