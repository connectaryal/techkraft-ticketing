import { Injectable, NotFoundException } from '@nestjs/common';
import { EventStatus } from '@workspace/db';
import type { EventDetail, EventSummary } from '@workspace/shared';
import { PrismaService } from '../prisma/prisma.service.js';

const EVENT_SUMMARY_SELECT = {
  id: true,
  slug: true,
  title: true,
  description: true,
  venue: true,
  location: true,
  startDate: true,
  status: true,
} as const;

const TICKET_TYPE_AVAILABILITY_SELECT = {
  id: true,
  name: true,
  description: true,
  price: true,
  totalQuantity: true,
  availableQuantity: true,
} as const;

const DEFAULT_EVENTS_LIMIT = 50;
const MAX_EVENTS_LIMIT = 100;

@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  async findPublishedEvents(options?: {
    limit?: number;
    offset?: number;
  }): Promise<EventSummary[]> {
    const limit = Math.min(
      MAX_EVENTS_LIMIT,
      Math.max(1, options?.limit ?? DEFAULT_EVENTS_LIMIT),
    );
    const offset = Math.max(0, options?.offset ?? 0);

    return this.prisma.event.findMany({
      where: { status: EventStatus.PUBLISHED },
      select: EVENT_SUMMARY_SELECT,
      orderBy: { startDate: 'asc' },
      take: limit,
      skip: offset,
    });
  }

  async findPublishedEventBySlug(slug: string): Promise<EventDetail> {
    const event = await this.prisma.event.findUnique({
      where: { slug },
      select: {
        ...EVENT_SUMMARY_SELECT,
        ticketTypes: {
          select: TICKET_TYPE_AVAILABILITY_SELECT,
          orderBy: { price: 'desc' },
        },
      },
    });

    if (!event || event.status !== EventStatus.PUBLISHED) {
      throw new NotFoundException(`Event "${slug}" was not found.`);
    }

    return event;
  }
}
