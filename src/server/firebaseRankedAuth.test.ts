import test from 'node:test';
import assert from 'node:assert/strict';
import { createFirebaseRankedAuth, getRankedPrincipal, type FirebaseTokenVerifier } from './firebaseRankedAuth';

function invoke(
  authorization: string | undefined,
  verifier: FirebaseTokenVerifier,
) {
  const response = {
    statusCode: 200,
    body: undefined as unknown,
    locals: {} as Record<string, unknown>,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(body: unknown) {
      this.body = body;
      return this;
    },
  };
  let nextCalls = 0;
  const request = {
    header(name: string) {
      return name.toLowerCase() === 'authorization' ? authorization : undefined;
    },
  };
  const next = () => { nextCalls += 1; };
  return {
    response,
    nextCalls: () => nextCalls,
    run: () => createFirebaseRankedAuth(verifier)(request as never, response as never, next),
  };
}

test('verifies bearer token with revocation checks and stores server principal', async () => {
  let verifiedToken = '';
  let revocationCheck = false;
  const verifier: FirebaseTokenVerifier = {
    verifyIdToken: async (token, checkRevoked) => {
      verifiedToken = token;
      revocationCheck = checkRevoked;
      return { uid: 'trusted-player-7' };
    },
  };
  const call = invoke('Bearer signed.firebase.token', verifier);
  await call.run();

  assert.equal(verifiedToken, 'signed.firebase.token');
  assert.equal(revocationCheck, true);
  assert.equal(call.nextCalls(), 1);
  assert.deepEqual(getRankedPrincipal(call.response), { uid: 'trusted-player-7' });
});

test('rejects missing and malformed authorization headers without calling verifier', async () => {
  let calls = 0;
  const verifier: FirebaseTokenVerifier = {
    verifyIdToken: async () => {
      calls += 1;
      return { uid: 'player' };
    },
  };
  for (const header of [undefined, '', 'Basic abc', 'Bearer ', 'Bearer token with spaces']) {
    const call = invoke(header, verifier);
    await call.run();
    assert.equal(call.response.statusCode, 401);
    assert.equal(call.nextCalls(), 0);
  }
  assert.equal(calls, 0);
});

test('rejects revoked, expired, invalid tokens without exposing verifier details', async () => {
  const verifier: FirebaseTokenVerifier = {
    verifyIdToken: async () => { throw new Error('token revoked for internal reason'); },
  };
  const call = invoke('Bearer revoked.token', verifier);
  await call.run();
  assert.equal(call.response.statusCode, 401);
  assert.deepEqual(call.response.body, { error: 'Authentication required.' });
  assert.equal(call.nextCalls(), 0);
});

test('rejects verifier output without a valid UID', async () => {
  const verifier: FirebaseTokenVerifier = {
    verifyIdToken: async () => ({ uid: '  ' }),
  };
  const call = invoke('Bearer valid.signature', verifier);
  await call.run();
  assert.equal(call.response.statusCode, 401);
  assert.equal(call.nextCalls(), 0);
});

test('route principal accessor fails closed when middleware was skipped', () => {
  assert.throws(() => getRankedPrincipal({ locals: {} }), /principal is missing/);
});
