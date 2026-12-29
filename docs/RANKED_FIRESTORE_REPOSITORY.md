# Ranked Firestore repository adapter

`src/server/firestoreRankedRepository.ts` implements the persistence port consumed
by `RankedService`.

## Collections and fields

- `players/{uid}`: trusted `rating`, `region`, and `rankedEligible`.
- `rankedQueue/{uid}`: one active ticket per player, with server-derived rating,
  region, mode, and queue timestamp.
- `rankedMatches/{matchId}`: durable match creation record and rating snapshots.

## Transaction boundaries

- Enqueue reads the player's queue document and creates it only when absent.
- Cancel deletes only a ticket still in `queued` state.
- Matchmaking reads an oldest-first bounded queue query, runs the existing
  deterministic fair-pair selector, marks both queue documents `matched`, and
  creates the match record in the same Firestore transaction.
- Firestore transaction retries provide conflict handling when two workers race
  to claim the same queue entries.

The adapter accepts a narrow structural Firestore port so its transaction
behavior can be tested without credentials or a live Firebase project. The server bootstrap in `src/server/firebaseAdminBootstrap.ts` supplies the Firebase Admin Firestore instance through this port and must never expose it to browser code.

## Deliberate limits

The repository adapter does not deploy rules or verify match gameplay/results. Firebase Admin initialization is implemented in `src/server/firebaseAdminBootstrap.ts` and the authenticated queue router is mounted by `server.ts` only when `RANKED_FIREBASE_ENABLED=true` and the project ID matches `tarkam-sore`. Keep that flag off until the hosting runtime identity and IAM permissions are configured. Match settlement and score verification remain separate trusted backend operations. No public matchmaking worker route is exposed.

The queue query is capped at 100 oldest tickets per transaction to bound
transaction work. A production scheduler should call the matcher repeatedly
and use operational metrics to detect sustained queue backlog.

## Atomic match settlement

The repository also exposes `settleMatch`, which is restricted to trusted
server-side callers after an independent gameplay verifier has established the
final score. It is not a client-facing score submission API.

The settlement transaction:
- Reads the match, the `rankedSettlements/{matchId}` idempotency record, both
  player profiles, and both leaderboard rows before writing.
- Rejects missing participants, non-settleable match states, and rating
  snapshots that no longer match the trusted profiles.
- Derives the outcome and Elo changes using `settleVerifiedRankedMatch`.
- Writes the immutable settlement record, marks the match completed, updates
  both player ratings/divisions, and updates both leaderboard rows together.
- Returns the existing settlement on replay without applying rating or stat
  changes a second time.

The transaction prevents duplicate settlement writes, but it does not verify
gameplay telemetry or decide whether a submitted score is truthful. That
independent verifier and authenticated route are still required before
production use.

After a successful settlement, both matched queue documents are deleted in the
same transaction. This releases both participants to enter a later ranked
queue; failed settlements leave their matched tickets intact for safe recovery.
