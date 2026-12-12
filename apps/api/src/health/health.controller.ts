import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import {
  HealthService,
  type DatabaseHealthResponse,
  type HealthResponse,
} from './health.service.js';

@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  getHealth(): HealthResponse {
    return this.healthService.getHealth();
  }

  @Get('db')
  async getDatabaseHealth(): Promise<DatabaseHealthResponse> {
    const result = await this.healthService.getDatabaseHealth();
    if (result.status !== 'ok') {
      throw new ServiceUnavailableException(result);
    }
    return result;
  }
}
