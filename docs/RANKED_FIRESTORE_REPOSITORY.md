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
behavior can be tested without credentials or a live Firebase project. A
server bootstrap must pass the Firebase Admin Firestore instance through this
port and must never expose it to browser code.

## Deliberate limits

This repository does not initialize Firebase Admin, authenticate requests,
deploy rules, or verify match gameplay/results. It is not wired into
`server.ts` yet. Match settlement and score verification remain separate
trusted backend operations. Do not expose a public matchmaking worker route
until Admin Auth verification and the server runtime identity are configured.

The queue query is capped at 100 oldest tickets per transaction to bound
transaction work. A production scheduler should call the matcher repeatedly
and use operational metrics to detect sustained queue backlog.
