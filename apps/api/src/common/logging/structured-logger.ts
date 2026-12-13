import { Logger } from '@nestjs/common';

export type LogLevel = 'log' | 'warn' | 'error';

export function logStructuredEvent(
  logger: Logger,
  level: LogLevel,
  event: string,
  metadata: Record<string, string | number | boolean | null | undefined>,
): void {
  const payload = JSON.stringify({
    event,
    timestamp: new Date().toISOString(),
    ...metadata,
  });

  if (level === 'error') {
    logger.error(payload);
  } else if (level === 'warn') {
    logger.warn(payload);
  } else {
    logger.log(payload);
  }
}
