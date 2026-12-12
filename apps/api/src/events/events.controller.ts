import { Controller, Get, Param } from '@nestjs/common';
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
  findAll(): Promise<EventSummary[]> {
    return this.eventsService.findPublishedEvents();
  }

  @Get(API_ROUTES.EVENTS.BY_SLUG)
  findOne(
    @Param({ schema: eventSlugParamSchema }) params: EventSlugParam,
  ): Promise<EventDetail> {
    return this.eventsService.findPublishedEventBySlug(params.slug);
  }
}
