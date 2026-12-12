import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  Post,
} from '@nestjs/common';
import {
  createBookingSchema,
  idempotencyKeyHeaderSchema,
  type BookingResponse,
  type CreateBookingInput,
} from '@workspace/shared';
import { BookingsService } from './bookings.service.js';

@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  create(
    @Body({ schema: createBookingSchema }) body: CreateBookingInput,
    @Headers('idempotency-key') rawIdempotencyKey: string | undefined,
  ): Promise<BookingResponse> {
    const parsedKey = idempotencyKeyHeaderSchema.safeParse(rawIdempotencyKey);
    if (!parsedKey.success) {
      throw new BadRequestException({
        error: 'Bad Request',
        message: parsedKey.error.issues.map((issue) => issue.message),
      });
    }

    return this.bookingsService.createBooking(body, parsedKey.data);
  }
}
