import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { getEnvConfig } from '../config/env.js';
import {
  BookingsService,
  type ExpireBookingsResult,
} from './bookings.service.js';

@Injectable()
export class BookingExpirationScheduler
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(BookingExpirationScheduler.name);
  private intervalHandle: NodeJS.Timeout | null = null;
  private isRunning = false;

  constructor(private readonly bookingsService: BookingsService) {}

  onModuleInit(): void {
    const config = getEnvConfig();
    if (config.nodeEnv === 'test') {
      return;
    }

    this.intervalHandle = setInterval(() => {
      void this.runSweep();
    }, config.expirationSweepIntervalMs);
    this.intervalHandle.unref();

    this.logger.log(
      `Reservation expiration sweep scheduled every ${config.expirationSweepIntervalMs}ms.`,
    );
  }

  onModuleDestroy(): void {
    if (this.intervalHandle) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }
  }

  async runSweep(now?: Date): Promise<ExpireBookingsResult | null> {
    if (this.isRunning) {
      return null;
    }

    this.isRunning = true;
    try {
      const result = await this.bookingsService.expireExpiredBookings({ now });
      if (result.expiredCount > 0) {
        this.logger.log(
          `Expired ${result.expiredCount} overdue booking reservation(s).`,
        );
      }
      return result;
    } catch (error) {
      this.logger.error(
        'Failed to run reservation expiration sweep.',
        error instanceof Error ? error.stack : String(error),
      );
      return null;
    } finally {
      this.isRunning = false;
    }
  }
}
