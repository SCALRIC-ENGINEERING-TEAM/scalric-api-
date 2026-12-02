import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

export interface HealthStatus {
  status: 'ok';
  service: string;
  time: string;
}

@ApiTags('health')
@Controller('health')
export class HealthController {
  @Get()
  @ApiOperation({ summary: 'Liveness check for load balancers and uptime monitors' })
  check(): HealthStatus {
    return { status: 'ok', service: 'scalric-api', time: new Date().toISOString() };
  }
}
