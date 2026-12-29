# Firebase / Firestore ranked security baseline

This repository contains a deny-by-default Firestore rules baseline in
`firestore.rules`, referenced by `firebase.json`.

## Data ownership

| Collection | Client access | Trusted backend |
| --- | --- | --- |
| `players/{uid}` | Read own document only | Create/update profile and rating |
| `leaderboard/{uid}` | Read when signed in | Publish ranking projection |
| `rankedMatches/{matchId}` | Read only as a participant | Create match, verify result, settle rating |
| `rankedQueue/{uid}` | Read own queue status only | Enqueue, cancel, and atomically match |
| `seasons/{seasonId}` | Read when signed in | Publish season metadata |

All client writes are denied. This is intentional: a modified game client must
not be able to award itself rating, alter match scores, create queue tickets for
other users, or forge leaderboard rows.

## Important deployment notes

- These rules are source configuration only. They have **not** been deployed
  to the user's Firebase project.
- Do not deploy until the intended Firebase project is confirmed and the
  Firestore collections/data model are reviewed.
- Firebase Admin SDK / server credentials must remain server-side. Never put a
  service-account key in Vite variables, browser bundles, or the repository.
- Admin SDK requests bypass Firestore Security Rules. The backend must still
  authenticate Firebase ID tokens, authorize participants, validate match
  state transitions, and use Firestore transactions for queue claiming and
  ranked settlement.
- Firestore is for durable profiles, queue state, match records, ratings, and
  leaderboard projections; it is not a real-time authoritative simulation
  transport.
- App Check is not a substitute for Authentication or server-side validation.
- This baseline intentionally has no client profile-edit permissions yet.
  Add a narrow validated profile endpoint/rule only when the exact editable
  fields and UI are implemented.

## Emulator validation

Before production deployment, run the Firestore Rules Emulator tests for:
- unauthenticated reads and all writes are denied;
- a player can read only their own private profile and queue document;
- a player can read leaderboard and season documents when authenticated;
- only match participants can read a match;
- no client can create or modify match, queue, rating, or leaderboard data.
