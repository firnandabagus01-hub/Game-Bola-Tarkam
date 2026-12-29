# Firebase Admin Ranked runtime setup

The server-side Ranked queue API is mounted only when
`RANKED_FIREBASE_ENABLED=true` and `FIREBASE_PROJECT_ID=tarkam-sore`.

## Runtime identity

The server initializes Firebase Admin using Application Default Credentials.
No service-account JSON key belongs in this repository or in browser code.

- On Google Cloud Run, attach a dedicated runtime service account to the service.
- Grant that identity the minimum required permissions to verify Firebase ID
  tokens and read/write the Ranked Firestore collections.
- On another supported host, supply Application Default Credentials through
  that host's secret/file facility using `GOOGLE_APPLICATION_CREDENTIALS`.
- Keep `RANKED_FIREBASE_ENABLED=false` until the identity and permissions have
  been verified in the deployed environment.

The bootstrap rejects any project other than `tarkam-sore` and checks the
initialized Admin app's project ID before mounting routes.

## Firestore preparation

Deploy `firestore.rules` to the `tarkam-sore` project. Admin SDK calls bypass
Firestore Security Rules, so the runtime identity and server validation are
the security boundary for writes.

Create trusted player documents at `players/{Firebase UID}` with:
- `rating`: integer from 100 through 3000
- `region`: non-empty server-approved matchmaking region
- `rankedEligible`: boolean; keep false until eligibility and anti-cheat
  checks are ready

The player document must be provisioned by a trusted backend/admin process.
The client cannot set rating, region, or eligibility.

## Current safety boundary

The API currently exposes authenticated queue join/cancel only. It does not
expose matchmaking worker execution or score submission. Ranked matches must
not be treated as playable/settleable until a server-authoritative match
simulator/verifier, disconnect handling, and trusted settlement worker are
implemented and tested. Do not set `rankedEligible=true` for real users yet.

## Deployment is separate

This repository change does not deploy the server, assign a Cloud Run service
identity, grant IAM roles, deploy Firestore rules, or enable the runtime flag.
Those are environment-specific operations and must be completed in the target
hosting project before the API can become live.
