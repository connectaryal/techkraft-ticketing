import { Controller, Get, Header, Param, Query } from '@nestjs/common';
import {
  eventSlugParamSchema,
  type EventDetail,
  type EventSlugParam,
  type EventSummary,
} from '@workspace/shared';
import { API_ROUTES } from '../common/constants/route.js';
import { EventsService } from './events.service.js';

@Controller(API_ROUTES.EVENTS.BASE)
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get()
  @Header('Cache-Control', 'public, max-age=5, stale-while-revalidate=15')
  findAll(
    @Query('limit') rawLimit?: string,
    @Query('offset') rawOffset?: string,
  ): Promise<EventSummary[]> {
    const limit = rawLimit !== undefined ? Number(rawLimit) : undefined;
    const offset = rawOffset !== undefined ? Number(rawOffset) : undefined;
    return this.eventsService.findPublishedEvents({
      limit: Number.isInteger(limit) ? limit : undefined,
      offset: Number.isInteger(offset) ? offset : undefined,
    });
  }

  @Get(API_ROUTES.EVENTS.BY_SLUG)
  findOne(
    @Param({ schema: eventSlugParamSchema }) params: EventSlugParam,
  ): Promise<EventDetail> {
    return this.eventsService.findPublishedEventBySlug(params.slug);
  }
}
