import { Controller, Get, Param } from '@nestjs/common';
import {
  eventSlugParamSchema,
  type EventDetail,
  type EventSlugParam,
  type EventSummary,
} from '@workspace/shared';
import { EventsService } from './events.service.js';

@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get()
  findAll(): Promise<EventSummary[]> {
    return this.eventsService.findPublishedEvents();
  }

  @Get(':slug')
  findOne(
    @Param({ schema: eventSlugParamSchema }) params: EventSlugParam,
  ): Promise<EventDetail> {
    return this.eventsService.findPublishedEventBySlug(params.slug);
  }
}
