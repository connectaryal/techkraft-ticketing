import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import type {
  DatabaseHealthResponse,
  HealthResponse,
} from '@workspace/shared';
import { API_ROUTES } from '../common/constants/route.js';
import { HealthService } from './health.service.js';

@Controller(API_ROUTES.HEALTH.BASE)
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  getHealth(): HealthResponse {
    return this.healthService.getHealth();
  }

  @Get(API_ROUTES.HEALTH.DB)
  async getDatabaseHealth(): Promise<DatabaseHealthResponse> {
    const result = await this.healthService.getDatabaseHealth();
    if (result.status !== 'ok') {
      throw new ServiceUnavailableException(result);
    }
    return result;
  }
}
