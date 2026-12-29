# Firebase Admin Ranked runtime setup

The server-side Ranked API is mounted only when
`RANKED_FIREBASE_ENABLED=true` and `FIREBASE_PROJECT_ID=tarkam-sore`.

## Runtime identity

The server initializes Firebase Admin using Application Default Credentials.
No service-account JSON key belongs in this repository or browser code.

- On Google Cloud Run, attach a dedicated runtime service account.
- Grant that identity only the required Firebase Authentication verification
  and Firestore access.
- On another supported host, supply Application Default Credentials through
  that host's secret/file facility using `GOOGLE_APPLICATION_CREDENTIALS`.
- Keep `RANKED_FIREBASE_ENABLED=false` until identity and permissions have
  been verified in the deployed environment.

## Player profile provisioning

An authenticated player can call `POST /api/ranked/profile`. The server
verifies the Firebase ID token (including revocation checks) and derives the
document ID exclusively from the verified Firebase UID.

For a new account, the server creates `players/{uid}` atomically with:
- `rating: 1000`
- `region: "asia"` (server default; not accepted from the client)
- `rankedEligible: false`
- server-generated `createdAt` and `updatedAt` timestamps

Calling the endpoint again returns the existing validated profile without
resetting it. Existing malformed profiles fail closed and require trusted
migration. Client-supplied UID, rating, region, and eligibility are ignored.
The endpoint does not grant Ranked eligibility or start a match.

## Queue status

An authenticated player can call `GET /api/ranked/queue` to read only their
own durable queue state. The server derives the player document key from the
verified Firebase UID; the client cannot query another player's queue. The
response is one of `not_queued`, `queued` (with server-stored ticket details),
or `matched` (with the match ID and server match timestamp). Clients may poll
this endpoint while waiting; it does not start a match or authorize gameplay.

## Firestore security

Deploy `firestore.rules` to `tarkam-sore`. Admin SDK calls bypass Firestore
Security Rules, so the runtime identity and server validation are the write
security boundary. Clients must not be allowed to write player competitive
fields, queue tickets, match results, or leaderboard rows.

## Current safety boundary

The API exposes authenticated profile provisioning and queue join/status/cancel. The Admin runtime also provides a bounded matchmaking worker. Its trigger is mounted only when both `RANKED_FIREBASE_ENABLED=true` and `RANKED_MATCHMAKING_WORKER_ENABLED=true`, and it requires a dedicated `RANKED_WORKER_TOKEN` of at least 32 characters. The private route is `POST /internal/ranked/matchmaking/run`; it accepts no player IDs, timestamps, or batch sizes from the caller. The server supplies its own clock and caps each run at 10 matches. The bearer token is compared in constant time and is never returned in responses.

A GitHub Actions workflow, `.github/workflows/ranked-matchmaking.yml`, invokes this route every five minutes and can also be run manually. Configure repository Actions secrets `TARKAM_RANKED_WORKER_URL` (the full HTTPS URL ending in `/internal/ranked/matchmaking/run`) and `TARKAM_RANKED_WORKER_TOKEN` (the same high-entropy value configured as the server's `RANKED_WORKER_TOKEN`). Do not put the token in workflow files, source code, or chat. The workflow fails visibly if either secret is missing or the service returns a non-success response.

Before any scheduled run, the queue matcher re-reads candidate player profiles in the same Firestore transaction and requires `rankedEligible=true` plus exact rating/region agreement with the queue ticket. Stale or ineligible tickets are skipped and remain queued for cancellation or investigation. A successful run changes the authenticated player's queue status to `matched`, which can be read through `GET /api/ranked/queue`.

This only automates pairing; it does not make the match playable or authorize score submission. Ranked matches must not be treated as playable or settleable until a server-authoritative gameplay verifier, live match synchronization, disconnect/reconnect handling, and trusted settlement worker are implemented and tested. Keep every new profile `rankedEligible=false` until those checks are ready.

## Deployment is separate

This code change does not deploy the server, assign a Cloud Run service
identity, grant IAM roles, deploy Firestore rules, set GitHub Actions secrets,
or enable runtime flags. The preview host must be able to run a persistent
Express server with Firebase Admin Application Default Credentials and the
configured worker token. Those environment-specific steps remain separate.
No hosting or billing configuration is changed by this implementation.
