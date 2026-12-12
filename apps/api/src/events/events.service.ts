import { Injectable, NotFoundException } from '@nestjs/common';
import { EventStatus } from '@workspace/db';
import type { EventDetailDto, EventSummaryDto } from '@workspace/shared';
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

@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  async findPublishedEvents(): Promise<EventSummaryDto[]> {
    return this.prisma.event.findMany({
      where: { status: EventStatus.PUBLISHED },
      select: EVENT_SUMMARY_SELECT,
      orderBy: { startDate: 'asc' },
    });
  }

  async findPublishedEventBySlug(slug: string): Promise<EventDetailDto> {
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
