import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ApplicationsController } from './applications/applications.controller';
import { AuditService } from './audit/audit.service';
import { AuthScopeGuard, JwtTokenVerifierService } from './auth/auth.guard';
import { CommonController } from './common/common.controller';
import { GrandMasterController } from './grand-master/grand-master.controller';
import { HealthController } from './health/health.controller';
import { MasterController } from './master/master.controller';
import { MeController } from './me/me.controller';
import { PrismaService } from './prisma/prisma.service';
import { PublicController } from './public/public.controller';
import { QrPassService } from './qr/qr-pass.service';
import { SeniorController } from './senior/senior.controller';
import { StudentController } from './student/student.controller';

@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
  ],
  controllers: [
    HealthController,
    MeController,
    PublicController,
    ApplicationsController,
    GrandMasterController,
    MasterController,
    SeniorController,
    StudentController,
    CommonController,
  ],
  providers: [
    PrismaService,
    AuditService,
    QrPassService,
    JwtTokenVerifierService,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthScopeGuard },
  ],
})
export class AppModule {}
