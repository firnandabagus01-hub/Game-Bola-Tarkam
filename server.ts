import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const MAX_CACHE_ENTRIES = 120;
const MAX_TEXT_LENGTH = 160;
const MAX_CONCURRENT_TTS = 4;
const TTS_RATE_WINDOW_MS = 60_000;
const TTS_RATE_LIMIT = 40;
const MAX_RATE_LIMIT_KEYS = 5_000;

const ttsRequestBuckets = new Map<string, { startedAt: number; count: number }>();

function consumeTtsRequest(ip: string, now = Date.now()): number {
  const current = ttsRequestBuckets.get(ip);
  if (!current || now - current.startedAt >= TTS_RATE_WINDOW_MS) {
    if (!current && ttsRequestBuckets.size >= MAX_RATE_LIMIT_KEYS) {
      for (const [key, bucket] of ttsRequestBuckets) {
        if (now - bucket.startedAt >= TTS_RATE_WINDOW_MS * 2) {
          ttsRequestBuckets.delete(key);
        }
      }
      if (ttsRequestBuckets.size >= MAX_RATE_LIMIT_KEYS) return 60;
    }
    ttsRequestBuckets.set(ip, { startedAt: now, count: 1 });
    return 0;
  }
  if (current.count >= TTS_RATE_LIMIT) {
    return Math.max(1, Math.ceil((TTS_RATE_WINDOW_MS - (now - current.startedAt)) / 1000));
  }
  current.count += 1;
  return 0;
}

// Dedicated module-scope v1beta client for Gemini 3.8 TTS
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const wavCache = new Map<string, Buffer>();
const inFlight = new Map<string, Promise<Buffer>>();

function setCache(key: string, buf: Buffer): void {
  if (wavCache.has(key)) wavCache.delete(key);
  wavCache.set(key, buf);
  if (wavCache.size > MAX_CACHE_ENTRIES) {
    const oldest = wavCache.keys().next().value;
    if (oldest !== undefined) wavCache.delete(oldest);
  }
}

function getCache(key: string): Buffer | undefined {
  const hit = wavCache.get(key);
  if (!hit) return undefined;
  // Refresh recency for simple LRU eviction
  wavCache.delete(key);
  wavCache.set(key, hit);
  return hit;
}

async function synthesizeCommentaryWav(text: string, mood: 'normal' | 'hype'): Promise<Buffer> {
  const style =
    mood === 'hype'
      ? 'Komentator sepak bola Indonesia yang sangat bersemangat, seru, lantang, dan natural seperti siaran langsung pertandingan'
      : 'Komentator sepak bola Indonesia yang hangat, akrab, santai, dan natural seperti siaran langsung pertandingan';

  const interaction = await audioAi.interactions.create({
    model: 'gemini-3.8-flash-lite-tts',
    input: [
      {
        type: 'text',
        text,
        annotations: [
          {
            type: 'speech_metadata',
            style,
          },
        ],
      },
    ],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [
        {
          language: 'id-ID',
          voice: 'Fenrir',
        },
      ],
    },
    store: false,
  });

  const audio = interaction.output_audio;
  if (!audio?.data) {
    throw new Error('Model did not return audio data.');
  }
  return Buffer.from(audio.data, 'base64');
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '16kb' }));

  // Ranked routes stay disabled unless the host explicitly enables the
  // server-side Firebase Admin runtime with its Application Default Credentials.
  if (process.env.RANKED_FIREBASE_ENABLED === 'true') {
    const configuredProjectId = process.env.FIREBASE_PROJECT_ID;
    if (configuredProjectId !== 'tarkam-sore') {
      throw new Error('RANKED_FIREBASE_ENABLED requires FIREBASE_PROJECT_ID=tarkam-sore.');
    }
    const { createDefaultFirebaseAdminRankedRuntime } = await import('./src/server/firebaseAdminBootstrap');
    const rankedRuntime = createDefaultFirebaseAdminRankedRuntime(configuredProjectId);
    app.use('/api/ranked', rankedRuntime.router);

    // The scheduled matchmaking trigger is separately opt-in and protected
    // by a dedicated service token. It is never part of the player API.
    if (process.env.RANKED_MATCHMAKING_WORKER_ENABLED === 'true') {
      const workerToken = process.env.RANKED_WORKER_TOKEN;
      if (!workerToken || workerToken.length < 32) {
        throw new Error('RANKED_MATCHMAKING_WORKER_ENABLED requires a 32+ character RANKED_WORKER_TOKEN.');
      }
      const { createRankedWorkerRouter } = await import('./src/server/rankedWorkerRoutes');
      app.use('/internal/ranked', createRankedWorkerRouter(workerToken, rankedRuntime.matchmakingWorker));
      console.log('[ranked] Private scheduled matchmaking trigger enabled.');
    }

    console.log('[ranked] Firebase Admin queue routes enabled for tarkam-sore.');
  }

  app.post('/api/commentary-tts', async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({ error: 'GEMINI_API_KEY is not configured.' });
        return;
      }

      const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      const mood: 'normal' | 'hype' = req.body?.mood === 'hype' ? 'hype' : 'normal';

      if (rawText.length < 2 || rawText.length > MAX_TEXT_LENGTH) {
        res.status(400).json({ error: 'Commentary text must be between 2 and 160 characters.' });
        return;
      }

      // Per-process IP throttling protects the public TTS route from repeated abuse.
      // Use the socket peer address rather than trusting caller-supplied forwarding headers.
      const retryAfter = consumeTtsRequest(req.socket.remoteAddress || 'unknown');
      if (retryAfter > 0) {
        res.setHeader('Retry-After', String(retryAfter));
        res.status(429).json({ error: 'Too many commentary requests. Please try again shortly.' });
        return;
      }

      const cacheKey = `${mood}:${rawText}`;
      const cached = getCache(cacheKey);
      if (cached) {
        res.setHeader('Content-Type', 'audio/wav');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.status(200).send(cached);
        return;
      }

      let pending = inFlight.get(cacheKey);
      if (!pending && inFlight.size >= MAX_CONCURRENT_TTS) {
        res.setHeader('Retry-After', '5');
        res.status(429).json({ error: 'Commentary audio is busy. Please try again shortly.' });
        return;
      }

      if (!pending) {
        pending = synthesizeCommentaryWav(rawText, mood)
          .then((buf) => {
            setCache(cacheKey, buf);
            return buf;
          })
          .finally(() => {
            inFlight.delete(cacheKey);
          });
        inFlight.set(cacheKey, pending);
      }

      const wavBuffer = await pending;
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.status(200).send(wavBuffer);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'TTS generation failed.';
      console.error('[commentary-tts]', msg);
      res.status(502).json({ error: 'Commentary audio is temporarily unavailable.' });
    }
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
