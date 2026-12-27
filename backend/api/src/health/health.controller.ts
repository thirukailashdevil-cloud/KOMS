import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get('live')
  live() {
    return { status: 'ok', service: 'koms-api', timestamp: new Date().toISOString() };
  }

  @Public()
  @Get('ready')
  async ready() {
    let db = 'unconfigured';
    if (process.env.DATABASE_URL) {
      await this.prisma.$queryRaw`SELECT 1`;
      db = 'connected';
    }
    return { status: 'ready', db, timestamp: new Date().toISOString() };
  }
}
