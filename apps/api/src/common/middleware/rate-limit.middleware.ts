import type { NextFunction, Request, Response } from 'express';

export interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
  enabled: boolean;
}

interface BucketEntry {
  timestamps: number[];
}

const PROTECTED_BOOKING_MUTATION = /^\/api\/v1\/bookings(?:\/[^/]+\/pay)?\/?$/;

export function createMutationRateLimitMiddleware(options: RateLimitOptions) {
  const buckets = new Map<string, BucketEntry>();
  let lastCleanupAt = Date.now();

  return (req: Request, res: Response, next: NextFunction): void => {
    if (!options.enabled || req.method !== 'POST') {
      next();
      return;
    }

    const path = req.path || req.originalUrl.split('?')[0] || '';
    if (!PROTECTED_BOOKING_MUTATION.test(path)) {
      next();
      return;
    }

    const now = Date.now();
    const windowStart = now - options.windowMs;

    // Periodic bounded cleanup to prevent unbounded memory growth across IPs.
    if (now - lastCleanupAt > options.windowMs) {
      for (const [key, entry] of buckets.entries()) {
        const recent = entry.timestamps.filter((ts) => ts > windowStart);
        if (recent.length === 0) {
          buckets.delete(key);
        } else {
          entry.timestamps = recent;
        }
      }
      lastCleanupAt = now;
    }

    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const entry = buckets.get(clientIp) ?? { timestamps: [] };
    entry.timestamps = entry.timestamps.filter((ts) => ts > windowStart);

    if (entry.timestamps.length >= options.maxRequests) {
      const oldestTs = entry.timestamps[0] ?? now;
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((oldestTs + options.windowMs - now) / 1000),
      );
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
      res.setHeader('X-RateLimit-Remaining', '0');
      res.status(429).json({
        statusCode: 429,
        error: 'Too Many Requests',
        message: 'Too many booking requests. Please retry shortly.',
        path: req.originalUrl || req.url,
        timestamp: new Date(now).toISOString(),
      });
      return;
    }

    entry.timestamps.push(now);
    buckets.set(clientIp, entry);

    res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
    res.setHeader(
      'X-RateLimit-Remaining',
      String(Math.max(0, options.maxRequests - entry.timestamps.length)),
    );
    next();
  };
}
