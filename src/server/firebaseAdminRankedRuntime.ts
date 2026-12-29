import { createRankedRouter } from './rankedRoutes';
import { createFirebaseRankedAuth, type FirebaseTokenVerifier } from './firebaseRankedAuth';
import { FirestoreRankedRepository, type RankedFirestorePort } from './firestoreRankedRepository';
import { RankedService } from '../lib/rankedService';

/**
 * Minimal structural contracts keep the Firebase Admin SDK at the server
 * boundary. The concrete Admin SDK objects are supplied by the deployment
 * bootstrap; no credential material is read from client input or source files.
 */
export interface FirebaseAdminAuthPort {
  verifyIdToken(token: string, checkRevoked: true): Promise<{ uid: string }>;
}

export interface FirebaseAdminRankedRuntimeOptions {
  /** Project ID reported by the initialized Admin app, not a client value. */
  initializedProjectId: string;
  /** Expected Firebase project configured by the server deployment. */
  expectedProjectId: string;
  auth: FirebaseAdminAuthPort;
  firestore: unknown;
}

/**
 * Builds the authenticated player-facing Ranked router from already
 * initialized Firebase Admin services. Fails closed on project mismatch.
 *
 * The caller must initialize Admin SDK using deployment identity/secret
 * management before calling this function. This factory deliberately does
 * not initialize credentials, expose settlement, or start a matchmaking
 * worker.
 */
export function createFirebaseAdminRankedRuntime(
  options: FirebaseAdminRankedRuntimeOptions,
) {
  if (
    !options.expectedProjectId ||
    !options.initializedProjectId ||
    options.initializedProjectId !== options.expectedProjectId
  ) {
    throw new Error('Firebase Admin project does not match the configured Ranked project.');
  }

  const verifier: FirebaseTokenVerifier = {
    verifyIdToken: (token, checkRevoked) =>
      options.auth.verifyIdToken(token, checkRevoked),
  };
  const repository = new FirestoreRankedRepository(
    options.firestore as RankedFirestorePort,
  );
  const service = new RankedService(repository.dependencies);

  return {
    router: createRankedRouter(createFirebaseRankedAuth(verifier), service),
    repository,
  };
}
