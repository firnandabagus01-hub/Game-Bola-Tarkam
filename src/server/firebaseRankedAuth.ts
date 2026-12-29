import type { Request, RequestHandler } from 'express';

export interface VerifiedFirebaseToken {
  uid: string;
}

export interface FirebaseTokenVerifier {
  /**
   * Must be backed by Firebase Admin Auth.verifyIdToken(token, true).
   * The second argument checks token revocation and disabled users.
   */
  verifyIdToken(token: string, checkRevoked: true): Promise<VerifiedFirebaseToken>;
}

export interface RankedRequestPrincipal {
  uid: string;
}

function readBearerToken(header: string | undefined): string | null {
  if (!header) return null;
  const match = /^Bearer ([A-Za-z0-9._~-]+)$/i.exec(header.trim());
  return match?.[1] ?? null;
}

/**
 * Express middleware for routes that require a Firebase-authenticated player.
 *
 * The verifier must be Firebase Admin Auth, initialized only on the server.
 * Successful identity is written to res.locals.rankedPrincipal; route handlers
 * must never read a player ID from request body/query as an authority source.
 */
export function createFirebaseRankedAuth(verifier: FirebaseTokenVerifier): RequestHandler {
  return async (req: Request, res, next) => {
    const token = readBearerToken(req.header('authorization'));
    if (!token) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    try {
      const decoded = await verifier.verifyIdToken(token, true);
      if (!decoded || typeof decoded.uid !== 'string' || !decoded.uid.trim()) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      const principal: RankedRequestPrincipal = { uid: decoded.uid };
      res.locals.rankedPrincipal = principal;
      next();
    } catch {
      // Do not leak whether a token was expired, revoked, malformed, or unknown.
      res.status(401).json({ error: 'Authentication required.' });
    }
  };
}

export function getRankedPrincipal(res: { locals: Record<string, unknown> }): RankedRequestPrincipal {
  const principal = res.locals.rankedPrincipal as RankedRequestPrincipal | undefined;
  if (!principal || typeof principal.uid !== 'string' || !principal.uid.trim()) {
    throw new Error('Verified ranked principal is missing from request context.');
  }
  return principal;
}
