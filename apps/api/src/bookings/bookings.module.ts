import { Module } from '@nestjs/common';
import { BookingExpirationScheduler } from './booking-expiration.scheduler.js';
import { BookingsController } from './bookings.controller.js';
import { BookingsService } from './bookings.service.js';

@Module({
  controllers: [BookingsController],
  providers: [BookingsService, BookingExpirationScheduler],
  exports: [BookingsService, BookingExpirationScheduler],
})
export class BookingsModule {}
