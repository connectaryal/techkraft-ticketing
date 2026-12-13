import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { createMutationRateLimitMiddleware } from './rate-limit.middleware.js';

function createMockReqRes(method: string, path: string, ip = '127.0.0.1') {
  const headers = new Map<string, string>();
  const req = {
    method,
    path,
    originalUrl: path,
    url: path,
    ip,
    socket: { remoteAddress: ip },
  } as unknown as Request;

  let statusCode = 200;
  let body: unknown = null;
  const res = {
    setHeader: vi.fn((key: string, value: string) => {
      headers.set(key.toLowerCase(), value);
    }),
    status: vi.fn((code: number) => {
      statusCode = code;
      return res;
    }),
    json: vi.fn((payload: unknown) => {
      body = payload;
      return res;
    }),
  } as unknown as Response;

  return {
    req,
    res,
    headers,
    getStatus: () => statusCode,
    getBody: () => body,
  };
}

describe('createMutationRateLimitMiddleware', () => {
  it('enforces sliding-window limits on booking mutation routes and returns 429 with Retry-After', () => {
    const middleware = createMutationRateLimitMiddleware({
      windowMs: 60_000,
      maxRequests: 2,
      enabled: true,
    });

    const next = vi.fn();

    // First two POST /api/v1/bookings requests pass
    const r1 = createMockReqRes('POST', '/api/v1/bookings');
    middleware(r1.req, r1.res, next);
    const r2 = createMockReqRes('POST', '/api/v1/bookings/bk-1/pay');
    middleware(r2.req, r2.res, next);
    expect(next).toHaveBeenCalledTimes(2);

    // Third mutation request within window is rate-limited
    const r3 = createMockReqRes('POST', '/api/v1/bookings');
    middleware(r3.req, r3.res, next);
    expect(next).toHaveBeenCalledTimes(2);
    expect(r3.getStatus()).toBe(429);
    expect(r3.headers.get('retry-after')).toBeDefined();
    expect(r3.headers.get('x-ratelimit-remaining')).toBe('0');

    // Read-only GET requests are not rate-limited by mutation limiter
    const rGet = createMockReqRes('GET', '/api/v1/events');
    middleware(rGet.req, rGet.res, next);
    expect(next).toHaveBeenCalledTimes(3);
  });
});
