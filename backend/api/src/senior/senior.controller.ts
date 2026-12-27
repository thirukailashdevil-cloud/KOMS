import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AttendanceStatus, KomsRole, SeniorPermissionKey } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsArray, IsEnum, IsOptional, IsString, IsUUID, ValidateNested } from 'class-validator';
import { AuditService } from '../audit/audit.service';
import {
  AuthenticatedActor,
  CurrentActor,
  RequireSeniorPermission,
  Roles,
} from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { QrPassService } from '../qr/qr-pass.service';

class SeniorAttendanceEntryDto {
  @IsUUID() studentId: string;
  @IsEnum(AttendanceStatus) status: AttendanceStatus;
  @IsOptional() @IsString() idempotencyKey?: string;
}

class SeniorRecordAttendanceDto {
  @IsArray() @ValidateNested({ each: true }) @Type(() => SeniorAttendanceEntryDto)
  entries: SeniorAttendanceEntryDto[];
}

class SeniorQrScanDto {
  @IsUUID() sessionId: string;
  @IsString() token: string;
}

@ApiTags('senior')
@ApiBearerAuth()
@Roles(KomsRole.SENIOR)
@Controller('senior')
export class SeniorController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly qrPass: QrPassService,
  ) {}

  private requireSeniorDojo(actor: AuthenticatedActor): string {
    if (!actor.activeSeniorDojoId) {
      throw new ForbiddenException('No active Senior dojo assignment.');
    }
    return actor.activeSeniorDojoId;
  }

  @Get('dashboard')
  dashboard(@CurrentActor() actor: AuthenticatedActor) {
    const dojoId = this.requireSeniorDojo(actor);
    return {
      dojoId,
      grantedPermissions: actor.seniorPermissions,
      hasAnyPermission: actor.seniorPermissions.length > 0,
    };
  }

  @RequireSeniorPermission(SeniorPermissionKey.STUDENT_VIEW)
  @Get('students')
  listStudents(@CurrentActor() actor: AuthenticatedActor) {
    const dojoId = this.requireSeniorDojo(actor);
    return this.prisma.withRlsContext(actor.userId, (tx) =>
      tx.studentProfile.findMany({
        where: { dojoId },
        select: {
          id: true,
          memberId: true,
          status: true,
          user: { select: { fullName: true } },
          currentBelt: { select: { beltName: true, kyuDanLabel: true, colorHex: true } },
        },
        orderBy: { memberId: 'asc' },
      }),
    );
  }

  @RequireSeniorPermission(SeniorPermissionKey.ATTENDANCE_VIEW)
  @Get('attendance')
  listAttendance(@CurrentActor() actor: AuthenticatedActor) {
    const dojoId = this.requireSeniorDojo(actor);
    return this.prisma.withRlsContext(actor.userId, (tx) =>
      tx.attendanceSession.findMany({
        where: { dojoId },
        include: { records: true },
        orderBy: { sessionDate: 'desc' },
        take: 14,
      }),
    );
  }

  @RequireSeniorPermission(SeniorPermissionKey.ATTENDANCE_MARK)
  @Post('attendance/sessions/:sessionId/records')
  markAttendance(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('sessionId') sessionId: string,
    @Body() dto: SeniorRecordAttendanceDto,
  ) {
    const dojoId = this.requireSeniorDojo(actor);
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const session = await tx.attendanceSession.findUnique({ where: { id: sessionId } });
      if (!session || session.dojoId !== dojoId) {
        throw new ForbiddenException('Session is outside your assigned dojo.');
      }
      const saved = [];
      for (const e of dto.entries) {
        const student = await tx.studentProfile.findUnique({ where: { id: e.studentId } });
        if (!student || student.dojoId !== dojoId) {
          throw new ForbiddenException('Cannot mark attendance for a student outside your dojo.');
        }
        const rec = await tx.attendanceRecord.upsert({
          where: { sessionId_studentId: { sessionId, studentId: e.studentId } },
          create: {
            sessionId,
            studentId: e.studentId,
            dojoId,
            status: e.status,
            idempotencyKey: e.idempotencyKey,
            recordedBy: actor.userId,
          },
          update: { status: e.status, recordedBy: actor.userId },
        });
        saved.push(rec);
      }
      return saved;
    });
  }

  @RequireSeniorPermission(SeniorPermissionKey.ATTENDANCE_MARK)
  @Post('attendance/qr-scan')
  scanQr(@CurrentActor() actor: AuthenticatedActor, @Body() dto: SeniorQrScanDto) {
    const dojoId = this.requireSeniorDojo(actor);
    const payload = this.qrPass.verifyPass(dto.token, dojoId);
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const nonce = await tx.qrPassNonce.findUnique({ where: { nonce: payload.nonce } });
      if (!nonce || nonce.consumedAt || nonce.dojoId !== dojoId) {
        throw new BadRequestException('QR pass token is invalid or already consumed.');
      }
      await tx.qrPassNonce.update({
        where: { id: nonce.id },
        data: { consumedAt: new Date(), consumedBy: actor.userId },
      });
      const rec = await tx.attendanceRecord.upsert({
        where: { sessionId_studentId: { sessionId: dto.sessionId, studentId: payload.sid } },
        create: {
          sessionId: dto.sessionId,
          studentId: payload.sid,
          dojoId,
          status: 'PRESENT',
          source: 'QR_SCAN',
          recordedBy: actor.userId,
        },
        update: { status: 'PRESENT', source: 'QR_SCAN', recordedBy: actor.userId },
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        actorRole: actor.primaryRole,
        dojoScopeId: dojoId,
        action: 'SENIOR_QR_ATTENDANCE_RECORDED',
        entityType: 'attendance_records',
        entityId: rec.id,
      });
      return rec;
    });
  }
}
