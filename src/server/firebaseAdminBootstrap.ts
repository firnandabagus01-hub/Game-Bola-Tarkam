import { applicationDefault, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { createFirebaseAdminRankedRuntime } from './firebaseAdminRankedRuntime';

export const TARKAM_FIREBASE_PROJECT_ID = 'tarkam-sore';

function getOrInitializeAdminApp(projectId: string): App {
  if (projectId !== TARKAM_FIREBASE_PROJECT_ID) {
    throw new Error('Ranked Firebase project ID is not the approved TARKAM SORE project.');
  }

  const existing = getApps().find((candidate) => candidate.name === '[DEFAULT]');
  const app = existing ?? initializeApp({
    credential: applicationDefault(),
    projectId,
  });

  if (app.options.projectId !== projectId) {
    throw new Error('Initialized Firebase Admin app belongs to a different project.');
  }
  return app;
}

/**
 * Initializes Firebase Admin from the host's Application Default Credentials.
 *
 * On Google Cloud, use the runtime service identity with least-privilege
 * Firestore access. On another host, provide GOOGLE_APPLICATION_CREDENTIALS
 * through its secret/file mechanism. Never commit a service-account key.
 */
export function createDefaultFirebaseAdminRankedRuntime(projectId: string) {
  const app = getOrInitializeAdminApp(projectId);
  const auth = getAuth(app);
  const firestore = getFirestore(app);

  return createFirebaseAdminRankedRuntime({
    initializedProjectId: app.options.projectId ?? '',
    expectedProjectId: projectId,
    auth,
    firestore,
  });
}
