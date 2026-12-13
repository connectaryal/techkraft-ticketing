import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

export interface AppEnvConfig {
  nodeEnv: 'development' | 'production' | 'test';
  port: number;
  webUrl: string;
  databaseUrl: string;
  databasePoolMax: number;
  rateLimitWindowMs: number;
  rateLimitMaxRequests: number;
  reservationExpirationSeconds: number;
  expirationSweepIntervalMs: number;
}

const DEFAULT_PORT = 8000;
const DEFAULT_WEB_URL = 'http://localhost:3000';
const DEFAULT_DATABASE_POOL_MAX = 12;
const DEFAULT_RATE_LIMIT_WINDOW_MS = 60_000;
const DEFAULT_RATE_LIMIT_MAX_REQUESTS = 60;
const DEFAULT_RESERVATION_EXPIRATION_SECONDS = 900;
const DEFAULT_EXPIRATION_SWEEP_INTERVAL_MS = 30_000;
const VALID_NODE_ENVS = new Set(['development', 'production', 'test']);

let envLoaded = false;

export function loadEnvFileIfPresent(): void {
  if (envLoaded) {
    return;
  }
  envLoaded = true;
  const envPath = resolve(process.cwd(), '.env');
  if (existsSync(envPath)) {
    process.loadEnvFile(envPath);
  }
}

export function getEnvConfig(): AppEnvConfig {
  loadEnvFileIfPresent();

  const rawNodeEnv = process.env.NODE_ENV ?? 'development';
  if (!VALID_NODE_ENVS.has(rawNodeEnv)) {
    throw new Error(
      `Invalid NODE_ENV "${rawNodeEnv}". Expected development, production, or test.`,
    );
  }

  const rawPort = process.env.PORT;
  const port = rawPort ? Number(rawPort) : DEFAULT_PORT;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(
      `Invalid PORT "${rawPort}". Expected an integer between 1 and 65535.`,
    );
  }

  const webUrl =
    process.env.WEB_URL ?? process.env.WEB_ORIGIN ?? DEFAULT_WEB_URL;
  try {
    new URL(webUrl);
  } catch {
    throw new Error(`Invalid WEB_URL "${webUrl}". Expected a valid URL.`);
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl || !databaseUrl.trim()) {
    throw new Error('DATABASE_URL environment variable is required.');
  }

  const rawDatabasePoolMax = process.env.DATABASE_POOL_MAX;
  const databasePoolMax = rawDatabasePoolMax
    ? Number(rawDatabasePoolMax)
    : DEFAULT_DATABASE_POOL_MAX;
  if (
    !Number.isInteger(databasePoolMax) ||
    databasePoolMax < 1 ||
    databasePoolMax > 100
  ) {
    throw new Error(
      `Invalid DATABASE_POOL_MAX "${rawDatabasePoolMax}". Expected an integer between 1 and 100.`,
    );
  }

  const rawRateLimitWindowMs = process.env.RATE_LIMIT_WINDOW_MS;
  const rateLimitWindowMs = rawRateLimitWindowMs
    ? Number(rawRateLimitWindowMs)
    : DEFAULT_RATE_LIMIT_WINDOW_MS;
  if (!Number.isInteger(rateLimitWindowMs) || rateLimitWindowMs < 1000) {
    throw new Error(
      `Invalid RATE_LIMIT_WINDOW_MS "${rawRateLimitWindowMs}". Expected an integer of at least 1000.`,
    );
  }

  const rawRateLimitMaxRequests = process.env.RATE_LIMIT_MAX_REQUESTS;
  const rateLimitMaxRequests = rawRateLimitMaxRequests
    ? Number(rawRateLimitMaxRequests)
    : DEFAULT_RATE_LIMIT_MAX_REQUESTS;
  if (!Number.isInteger(rateLimitMaxRequests) || rateLimitMaxRequests < 1) {
    throw new Error(
      `Invalid RATE_LIMIT_MAX_REQUESTS "${rawRateLimitMaxRequests}". Expected a positive integer.`,
    );
  }

  const rawReservationExpirationSeconds =
    process.env.RESERVATION_EXPIRATION_SECONDS;
  const reservationExpirationSeconds = rawReservationExpirationSeconds
    ? Number(rawReservationExpirationSeconds)
    : DEFAULT_RESERVATION_EXPIRATION_SECONDS;
  if (
    !Number.isInteger(reservationExpirationSeconds) ||
    reservationExpirationSeconds < 1
  ) {
    throw new Error(
      `Invalid RESERVATION_EXPIRATION_SECONDS "${rawReservationExpirationSeconds}". Expected a positive integer.`,
    );
  }

  const rawExpirationSweepIntervalMs = process.env.EXPIRATION_SWEEP_INTERVAL_MS;
  const expirationSweepIntervalMs = rawExpirationSweepIntervalMs
    ? Number(rawExpirationSweepIntervalMs)
    : DEFAULT_EXPIRATION_SWEEP_INTERVAL_MS;
  if (
    !Number.isInteger(expirationSweepIntervalMs) ||
    expirationSweepIntervalMs < 100
  ) {
    throw new Error(
      `Invalid EXPIRATION_SWEEP_INTERVAL_MS "${rawExpirationSweepIntervalMs}". Expected an integer of at least 100.`,
    );
  }

  return {
    nodeEnv: rawNodeEnv as AppEnvConfig['nodeEnv'],
    port,
    webUrl,
    databaseUrl,
    databasePoolMax,
    rateLimitWindowMs,
    rateLimitMaxRequests,
    reservationExpirationSeconds,
    expirationSweepIntervalMs,
  };
}
