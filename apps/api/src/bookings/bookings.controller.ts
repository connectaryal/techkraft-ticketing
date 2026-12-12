import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import {
  createBookingSchema,
  idempotencyKeyHeaderSchema,
  simulatePaymentSchema,
  type BookingResponse,
  type CreateBookingInput,
  type SimulatePaymentInput,
} from '@workspace/shared';
import { API_ROUTES } from '../common/constants/route.js';
import { BookingsService } from './bookings.service.js';

@Controller(API_ROUTES.BOOKINGS.BASE)
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Get()
  findAll(
    @Query('email') email?: string,
    @Query('limit') rawLimit?: string,
    @Query('offset') rawOffset?: string,
  ): Promise<BookingResponse[]> {
    const limit = rawLimit !== undefined ? Number(rawLimit) : undefined;
    const offset = rawOffset !== undefined ? Number(rawOffset) : undefined;
    return this.bookingsService.listBookings(email, {
      limit: Number.isInteger(limit) ? limit : undefined,
      offset: Number.isInteger(offset) ? offset : undefined,
    });
  }

  @Get(API_ROUTES.BOOKINGS.BY_ID)
  findOne(@Param('id') id: string): Promise<BookingResponse> {
    return this.bookingsService.getBookingById(id);
  }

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

  @Post(API_ROUTES.BOOKINGS.PAY)
  @HttpCode(HttpStatus.OK)
  pay(
    @Param('id') id: string,
    @Body({ schema: simulatePaymentSchema }) body: SimulatePaymentInput,
  ): Promise<BookingResponse> {
    return this.bookingsService.payBooking(id, body);
  }
}
