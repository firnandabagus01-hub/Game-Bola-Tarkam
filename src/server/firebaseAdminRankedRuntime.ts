import type { Firestore } from 'firebase-admin/firestore';
import { createRankedRouter } from './rankedRoutes';
import { createFirebaseRankedAuth, type FirebaseTokenVerifier } from './firebaseRankedAuth';
import { FirestoreRankedRepository, type RankedFirestorePort } from './firestoreRankedRepository';
import { RankedService } from '../lib/rankedService';

export interface FirebaseAdminAuthPort {
  verifyIdToken(token: string, checkRevoked: true): Promise<{ uid: string }>;
}

export interface FirebaseAdminRankedRuntimeOptions {
  initializedProjectId: string;
  expectedProjectId: string;
  auth: FirebaseAdminAuthPort;
  firestore: unknown;
}

/**
 * Creates a player profile only after Firebase Admin verifies the caller.
 * Defaults are deliberately non-competitive: new accounts start in the
 * Asia queue region at 1000 rating, but are never Ranked-eligible.
 */
async function ensureRankedProfile(
  firestore: Firestore,
  uid: string,
  now: number,
) {
  if (!uid.trim() || !Number.isSafeInteger(now) || now <= 0) {
    throw new TypeError('A verified UID and server timestamp are required.');
  }

  const reference = firestore.collection('players').doc(uid);
  return firestore.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(reference);
    if (snapshot.exists) {
      const data = snapshot.data();
      if (
        !data ||
        !Number.isInteger(data.rating) || data.rating < 100 || data.rating > 3000 ||
        typeof data.region !== 'string' || !data.region.trim() ||
        typeof data.rankedEligible !== 'boolean'
      ) {
        throw new Error('Existing player profile requires trusted migration.');
      }
      return {
        created: false,
        profile: {
          uid,
          rating: data.rating as number,
          region: data.region,
          rankedEligible: data.rankedEligible,
        },
      };
    }

    const profile = {
      rating: 1000,
      region: 'asia',
      rankedEligible: false,
      createdAt: now,
      updatedAt: now,
    };
    transaction.create(reference, profile);
    return {
      created: true,
      profile: { uid, rating: profile.rating, region: profile.region, rankedEligible: false },
    };
  });
}

/**
 * Builds authenticated Ranked routes from already initialized Firebase Admin
 * services. It does not expose matchmaking workers or score settlement.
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
  const adminFirestore = options.firestore as Firestore;

  return {
    router: createRankedRouter(
      createFirebaseRankedAuth(verifier),
      service,
      (uid, now) => ensureRankedProfile(adminFirestore, uid, now),
    ),
    repository,
  };
}
