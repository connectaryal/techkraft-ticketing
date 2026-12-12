import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export const API_SERVICE_NAME = 'techkraft-ticketing-api';

export interface HealthResponse {
  status: 'ok';
  service: string;
  timestamp: string;
}

export interface DatabaseHealthResponse {
  status: 'ok' | 'error';
  service: string;
  database: 'connected' | 'disconnected';
  timestamp: string;
}

@Injectable()
export class HealthService {
  constructor(private readonly prisma: PrismaService) {}

  getHealth(): HealthResponse {
    return {
      status: 'ok',
      service: API_SERVICE_NAME,
      timestamp: new Date().toISOString(),
    };
  }

  async getDatabaseHealth(): Promise<DatabaseHealthResponse> {
    const connected = await this.prisma.checkConnection();
    return {
      status: connected ? 'ok' : 'error',
      service: API_SERVICE_NAME,
      database: connected ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    };
  }
}
