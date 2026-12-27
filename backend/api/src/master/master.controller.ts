import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Headers,
  NotFoundException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AttendanceStatus, FeeStatus, KomsRole, SeniorPermissionKey } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';
import { AuditService } from '../audit/audit.service';
import { AuthenticatedActor, CurrentActor, Roles } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { QrPassService } from '../qr/qr-pass.service';

class UpdateDojoDto {
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() trainingDays?: string;
  @IsOptional() @IsString() trainingTime?: string;
  @IsOptional() @IsString() phone?: string;
}

class ReviewAppDto {
  @IsOptional() @IsString() reviewNotes?: string;
}

class CreateSessionDto {
  @IsString() title: string;
  @IsString() sessionDate: string;
  @IsString() startTime: string;
  @IsString() endTime: string;
  @IsOptional() @IsString() levelLabel?: string;
  @IsString() instructorName: string;
}

class AttendanceEntryDto {
  @IsUUID() studentId: string;
  @IsEnum(AttendanceStatus) status: AttendanceStatus;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsString() idempotencyKey?: string;
}

class RecordAttendanceDto {
  @IsArray() @ValidateNested({ each: true }) @Type(() => AttendanceEntryDto)
  entries: AttendanceEntryDto[];
}

class PatchAttendanceDto {
  @IsEnum(AttendanceStatus) status: AttendanceStatus;
  @IsString() reason: string;
}

class QrScanDto {
  @IsUUID() sessionId: string;
  @IsString() token: string;
}

class CreateFeeRecordDto {
  @IsUUID() studentId: string;
  @IsString() label: string;
  @Type(() => Number) @IsInt() @Min(0) amountPaise: number;
  @Type(() => Number) @IsInt() @Min(0) paidAmountPaise: number;
  @IsString() dueDate: string;
  @IsEnum(FeeStatus) status: FeeStatus;
  @IsOptional() @IsString() receiptNo?: string;
  @IsOptional() @IsString() notes?: string;
}

class AssignSeniorDto {
  @IsOptional() @IsString() responsibilities?: string;
}

class UpdateSeniorPermissionsDto {
  @IsArray() @IsEnum(SeniorPermissionKey, { each: true })
  permissions: SeniorPermissionKey[];
}

class PromotionRequestDto {
  @IsUUID() studentId: string;
  @IsUUID() toBeltId: string;
  @IsOptional() @IsString() reviewNotes?: string;
}

class RegisterTournamentDto {
  @IsUUID() studentId: string;
  @IsOptional() @IsUUID() categoryId?: string;
}

@ApiTags('master')
@ApiBearerAuth()
@Roles(KomsRole.MASTER)
@Controller('master')
export class MasterController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly qrPass: QrPassService,
  ) {}

  private requireDojoScope(actor: AuthenticatedActor): string {
    if (!actor.activeMasterDojoId) {
      throw new ForbiddenException('No active dojo assignment found for this Master account.');
    }
    return actor.activeMasterDojoId;
  }

  @Get('dashboard')
  async dashboard(@CurrentActor() actor: AuthenticatedActor) {
    const dojoId = this.requireDojoScope(actor);
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const [dojo, totalStudents, pendingApps, feeAgg, recentAnnouncements] = await Promise.all([
        tx.dojo.findUnique({ where: { id: dojoId } }),
        tx.studentProfile.count({ where: { dojoId } }),
        tx.studentApplication.count({ where: { dojoId, status: 'PENDING' } }),
        tx.studentFeeRecord.aggregate({
          where: { dojoId },
          _sum: { amountPaise: true, paidAmountPaise: true },
        }),
        tx.announcement.findMany({
          where: {
            status: 'PUBLISHED',
            OR: [{ dojoId }, { targets: { some: { targetType: { in: ['ALL', 'PUBLIC'] } } } }],
          },
          orderBy: { publishedAt: 'desc' },
          take: 5,
        }),
      ]);
      const totalPaise = Number(feeAgg._sum.amountPaise ?? 0n);
      const paidPaise = Number(feeAgg._sum.paidAmountPaise ?? 0n);
      return {
        dojo,
        totalStudents,
        pendingStudentRequests: pendingApps,
        feeSummary: {
          totalPaise,
          collectedPaise: paidPaise,
          pendingPaise: totalPaise - paidPaise,
        },
        recentAnnouncements,
      };
    });
  }

  @Get('dojo')
  getDojo(@CurrentActor() actor: AuthenticatedActor) {
    const dojoId = this.requireDojoScope(actor);
    return this.prisma.withRlsContext(actor.userId, (tx) =>
      tx.dojo.findUnique({ where: { id: dojoId } }),
    );
  }

  @Patch('dojo')
  updateDojo(@CurrentActor() actor: AuthenticatedActor, @Body() dto: UpdateDojoDto) {
    const dojoId = this.requireDojoScope(actor);
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const updated = await tx.dojo.update({
        where: { id: dojoId },
        data: { ...dto, updatedBy: actor.userId },
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        actorRole: actor.primaryRole,
        dojoScopeId: dojoId,
        action: 'DOJO_PROFILE_UPDATED',
        entityType: 'dojos',
        entityId: dojoId,
      });
      return updated;
    });
  }

  @Get('students')
  listStudents(@CurrentActor() actor: AuthenticatedActor) {
    const dojoId = this.requireDojoScope(actor);
    return this.prisma.withRlsContext(actor.userId, (tx) =>
      tx.studentProfile.findMany({
        where: { dojoId },
        include: {
          user: { select: { fullName: true, email: true, phone: true, accountStatus: true } },
          currentBelt: true,
        },
        orderBy: { memberId: 'asc' },
      }),
    );
  }

  @Get('applications')
  listApplications(@CurrentActor() actor: AuthenticatedActor) {
    const dojoId = this.requireDojoScope(actor);
    return this.prisma.withRlsContext(actor.userId, (tx) =>
      tx.studentApplication.findMany({ where: { dojoId }, orderBy: { createdAt: 'desc' } }),
    );
  }

  @Post('applications/:id/approve')
  async approveApplication(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @Body() dto: ReviewAppDto,
  ) {
    const dojoId = this.requireDojoScope(actor);
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const app = await tx.studentApplication.findUnique({ where: { id } });
      if (!app || app.dojoId !== dojoId) {
        throw new ForbiddenException('Student application is outside your dojo scope.');
      }
      if (app.status !== 'PENDING' && app.status !== 'CORRECTION_REQUESTED') {
        throw new BadRequestException(`Cannot approve application in status ${app.status}.`);
      }
      const updated = await tx.studentApplication.update({
        where: { id },
        data: {
          status: 'APPROVED',
          reviewNotes: dto.reviewNotes,
          reviewedBy: actor.userId,
          reviewedAt: new Date(),
        },
      });
      if (app.applicantUserId) {
        await tx.userProfile.update({
          where: { id: app.applicantUserId },
          data: { accountStatus: 'ACTIVE' },
        });
        await tx.userRoleAssignment.create({
          data: {
            userId: app.applicantUserId,
            role: 'STUDENT',
            dojoId,
            assignedBy: actor.userId,
          },
        });
        const count = await tx.studentProfile.count({ where: { dojoId } });
        const memberId = `KOMS-${new Date().getUTCFullYear()}-${String(count + 1).padStart(4, '0')}`;
        const student = await tx.studentProfile.create({
          data: {
            userId: app.applicantUserId,
            dojoId,
            assignedMasterId: actor.userId,
            memberId,
            createdBy: actor.userId,
          },
        });
        await tx.studentApplication.update({
          where: { id },
          data: { createdStudentId: student.id },
        });
      }
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        actorRole: actor.primaryRole,
        dojoScopeId: dojoId,
        action: 'STUDENT_APPLICATION_APPROVED',
        entityType: 'student_applications',
        entityId: id,
      });
      return updated;
    });
  }

  @Post('applications/:id/reject')
  async rejectApplication(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @Body() dto: ReviewAppDto,
  ) {
    const dojoId = this.requireDojoScope(actor);
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const app = await tx.studentApplication.findUnique({ where: { id } });
      if (!app || app.dojoId !== dojoId) {
        throw new ForbiddenException('Student application is outside your dojo scope.');
      }
      const updated = await tx.studentApplication.update({
        where: { id },
        data: {
          status: 'REJECTED',
          reviewNotes: dto.reviewNotes,
          reviewedBy: actor.userId,
          reviewedAt: new Date(),
        },
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        actorRole: actor.primaryRole,
        dojoScopeId: dojoId,
        action: 'STUDENT_APPLICATION_REJECTED',
        entityType: 'student_applications',
        entityId: id,
      });
      return updated;
    });
  }

  @Post('applications/:id/request-correction')
  async requestCorrection(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @Body() dto: ReviewAppDto,
  ) {
    const dojoId = this.requireDojoScope(actor);
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const app = await tx.studentApplication.findUnique({ where: { id } });
      if (!app || app.dojoId !== dojoId) {
        throw new ForbiddenException('Student application is outside your dojo scope.');
      }
      const updated = await tx.studentApplication.update({
        where: { id },
        data: {
          status: 'CORRECTION_REQUESTED',
          reviewNotes: dto.reviewNotes,
          reviewedBy: actor.userId,
          reviewedAt: new Date(),
        },
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        actorRole: actor.primaryRole,
        dojoScopeId: dojoId,
        action: 'STUDENT_APPLICATION_CORRECTION_REQUESTED',
        entityType: 'student_applications',
        entityId: id,
      });
      return updated;
    });
  }

  @Get('attendance')
  listAttendance(@CurrentActor() actor: AuthenticatedActor) {
    const dojoId = this.requireDojoScope(actor);
    return this.prisma.withRlsContext(actor.userId, (tx) =>
      tx.attendanceSession.findMany({
        where: { dojoId },
        include: { records: true },
        orderBy: { sessionDate: 'desc' },
        take: 30,
      }),
    );
  }

  @Post('attendance/sessions')
  createSession(@CurrentActor() actor: AuthenticatedActor, @Body() dto: CreateSessionDto) {
    const dojoId = this.requireDojoScope(actor);
    return this.prisma.withRlsContext(actor.userId, async (tx) =>
      tx.attendanceSession.create({
        data: {
          dojoId,
          title: dto.title,
          sessionDate: new Date(dto.sessionDate),
          startTime: dto.startTime,
          endTime: dto.endTime,
          levelLabel: dto.levelLabel ?? 'All Ranks',
          instructorName: dto.instructorName,
          createdBy: actor.userId,
        },
      }),
    );
  }

  @Post('attendance/sessions/:sessionId/records')
  async recordAttendance(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('sessionId') sessionId: string,
    @Body() dto: RecordAttendanceDto,
    @Headers('idempotency-key') headerIdempotencyKey?: string,
  ) {
    const dojoId = this.requireDojoScope(actor);
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const session = await tx.attendanceSession.findUnique({ where: { id: sessionId } });
      if (!session || session.dojoId !== dojoId) {
        throw new ForbiddenException('Session is outside your dojo scope.');
      }

      const results = [];
      for (const entry of dto.entries) {
        const student = await tx.studentProfile.findUnique({ where: { id: entry.studentId } });
        if (!student || student.dojoId !== dojoId) {
          throw new ForbiddenException(`Student ${entry.studentId} does not belong to your dojo.`);
        }
        const key = entry.idempotencyKey ?? headerIdempotencyKey ?? null;
        if (key) {
          const existing = await tx.attendanceRecord.findUnique({ where: { idempotencyKey: key } });
          if (existing) {
            results.push(existing);
            continue;
          }
        }
        const saved = await tx.attendanceRecord.upsert({
          where: { sessionId_studentId: { sessionId, studentId: entry.studentId } },
          create: {
            sessionId,
            studentId: entry.studentId,
            dojoId,
            status: entry.status,
            notes: entry.notes,
            idempotencyKey: key ?? undefined,
            recordedBy: actor.userId,
          },
          update: {
            status: entry.status,
            notes: entry.notes,
            recordedBy: actor.userId,
          },
        });
        results.push(saved);
      }
      return results;
    });
  }

  @Patch('attendance/records/:recordId')
  async correctAttendance(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('recordId') recordId: string,
    @Body() dto: PatchAttendanceDto,
  ) {
    const dojoId = this.requireDojoScope(actor);
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const rec = await tx.attendanceRecord.findUnique({ where: { id: recordId } });
      if (!rec || rec.dojoId !== dojoId) {
        throw new ForbiddenException('Attendance record is outside your dojo scope.');
      }
      await tx.attendanceCorrection.create({
        data: {
          attendanceRecordId: rec.id,
          dojoId,
          previousStatus: rec.status,
          newStatus: dto.status,
          reason: dto.reason,
          correctedBy: actor.userId,
        },
      });
      const updated = await tx.attendanceRecord.update({
        where: { id: recordId },
        data: { status: dto.status, recordedBy: actor.userId },
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        actorRole: actor.primaryRole,
        dojoScopeId: dojoId,
        action: 'ATTENDANCE_CORRECTED',
        entityType: 'attendance_records',
        entityId: recordId,
        metadata: { previous: rec.status, next: dto.status, reason: dto.reason },
      });
      return updated;
    });
  }

  @Post('attendance/qr-scan')
  async scanQrPass(@CurrentActor() actor: AuthenticatedActor, @Body() dto: QrScanDto) {
    const dojoId = this.requireDojoScope(actor);
    const payload = this.qrPass.verifyPass(dto.token, dojoId);

    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const nonceRow = await tx.qrPassNonce.findUnique({ where: { nonce: payload.nonce } });
      if (!nonceRow || nonceRow.studentId !== payload.sid || nonceRow.dojoId !== dojoId) {
        throw new BadRequestException('QR pass nonce is unrecognized.');
      }
      if (nonceRow.consumedAt) {
        throw new BadRequestException('QR pass has already been used (replay rejected).');
      }
      if (nonceRow.expiresAt.getTime() <= Date.now()) {
        throw new BadRequestException('QR pass expired.');
      }

      await tx.qrPassNonce.update({
        where: { id: nonceRow.id },
        data: { consumedAt: new Date(), consumedBy: actor.userId },
      });

      const record = await tx.attendanceRecord.upsert({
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
        action: 'QR_ATTENDANCE_RECORDED',
        entityType: 'attendance_records',
        entityId: record.id,
      });
      return record;
    });
  }

  @Get('fees')
  listFees(@CurrentActor() actor: AuthenticatedActor) {
    const dojoId = this.requireDojoScope(actor);
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const rows = await tx.studentFeeRecord.findMany({
        where: { dojoId },
        include: { student: { select: { memberId: true, user: { select: { fullName: true } } } } },
        orderBy: { dueDate: 'desc' },
      });
      return rows.map((r) => ({
        ...r,
        amountPaise: Number(r.amountPaise),
        paidAmountPaise: Number(r.paidAmountPaise),
      }));
    });
  }

  @Post('fees/records')
  async createFeeRecord(@CurrentActor() actor: AuthenticatedActor, @Body() dto: CreateFeeRecordDto) {
    const dojoId = this.requireDojoScope(actor);
    if (dto.paidAmountPaise > dto.amountPaise) {
      throw new BadRequestException('Paid amount cannot exceed total fee amount.');
    }
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const student = await tx.studentProfile.findUnique({ where: { id: dto.studentId } });
      if (!student || student.dojoId !== dojoId) {
        throw new ForbiddenException('Student does not belong to your dojo.');
      }
      const created = await tx.studentFeeRecord.create({
        data: {
          studentId: dto.studentId,
          dojoId,
          label: dto.label,
          amountPaise: BigInt(dto.amountPaise),
          paidAmountPaise: BigInt(dto.paidAmountPaise),
          dueDate: new Date(dto.dueDate),
          paidDate: dto.status === 'PAID' || dto.status === 'PARTIAL' ? new Date() : null,
          status: dto.status,
          receiptNo: dto.receiptNo,
          notes: dto.notes,
          recordedBy: actor.userId,
        },
      });
      await tx.feeRecordEvent.create({
        data: {
          feeRecordId: created.id,
          dojoId,
          newStatus: dto.status,
          newPaidPaise: BigInt(dto.paidAmountPaise),
          notes: dto.notes,
          recordedBy: actor.userId,
        },
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        actorRole: actor.primaryRole,
        dojoScopeId: dojoId,
        action: 'FEE_RECORD_CREATED',
        entityType: 'student_fee_records',
        entityId: created.id,
        metadata: { amountPaise: dto.amountPaise, paidAmountPaise: dto.paidAmountPaise, status: dto.status },
      });
      return {
        ...created,
        amountPaise: Number(created.amountPaise),
        paidAmountPaise: Number(created.paidAmountPaise),
      };
    });
  }

  @Get('seniors')
  listSeniors(@CurrentActor() actor: AuthenticatedActor) {
    const dojoId = this.requireDojoScope(actor);
    return this.prisma.withRlsContext(actor.userId, (tx) =>
      tx.seniorAssignment.findMany({
        where: { dojoId },
        include: {
          seniorUser: { select: { id: true, fullName: true, email: true } },
          permissions: true,
        },
      }),
    );
  }

  @Post('seniors/:userId/assign')
  assignSenior(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('userId') userId: string,
    @Body() dto: AssignSeniorDto,
  ) {
    const dojoId = this.requireDojoScope(actor);
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      // Zero permissions granted by default!
      const assignment = await tx.seniorAssignment.create({
        data: {
          dojoId,
          seniorUserId: userId,
          assignedByMasterId: actor.userId,
          responsibilities: dto.responsibilities ?? '',
          isActive: true,
        },
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        actorRole: actor.primaryRole,
        dojoScopeId: dojoId,
        action: 'SENIOR_ASSIGNED_ZERO_DEFAULT',
        entityType: 'senior_assignments',
        entityId: assignment.id,
      });
      return assignment;
    });
  }

  @Patch('seniors/:assignmentId/permissions')
  updateSeniorPermissions(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('assignmentId') assignmentId: string,
    @Body() dto: UpdateSeniorPermissionsDto,
  ) {
    const dojoId = this.requireDojoScope(actor);
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const assignment = await tx.seniorAssignment.findUnique({ where: { id: assignmentId } });
      if (!assignment || assignment.dojoId !== dojoId) {
        throw new ForbiddenException('Senior assignment is outside your dojo scope.');
      }
      await tx.seniorPermission.deleteMany({ where: { assignmentId } });
      for (const perm of Array.from(new Set(dto.permissions))) {
        await tx.seniorPermission.create({
          data: { assignmentId, permissionKey: perm, grantedBy: actor.userId },
        });
      }
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        actorRole: actor.primaryRole,
        dojoScopeId: dojoId,
        action: 'SENIOR_PERMISSIONS_UPDATED',
        entityType: 'senior_assignments',
        entityId: assignmentId,
        metadata: { permissions: dto.permissions },
      });
      return tx.seniorAssignment.findUnique({
        where: { id: assignmentId },
        include: { permissions: true },
      });
    });
  }

  @Delete('seniors/:assignmentId')
  revokeSenior(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('assignmentId') assignmentId: string,
  ) {
    const dojoId = this.requireDojoScope(actor);
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const assignment = await tx.seniorAssignment.findUnique({ where: { id: assignmentId } });
      if (!assignment || assignment.dojoId !== dojoId) {
        throw new ForbiddenException('Senior assignment is outside your dojo scope.');
      }
      await tx.seniorPermission.deleteMany({ where: { assignmentId } });
      const revoked = await tx.seniorAssignment.update({
        where: { id: assignmentId },
        data: { isActive: false, revokedAt: new Date() },
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        actorRole: actor.primaryRole,
        dojoScopeId: dojoId,
        action: 'SENIOR_REVOKED',
        entityType: 'senior_assignments',
        entityId: assignmentId,
      });
      return revoked;
    });
  }

  @Post('grading/promotions')
  submitPromotion(@CurrentActor() actor: AuthenticatedActor, @Body() dto: PromotionRequestDto) {
    const dojoId = this.requireDojoScope(actor);
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const student = await tx.studentProfile.findUnique({ where: { id: dto.studentId } });
      if (!student || student.dojoId !== dojoId) {
        throw new ForbiddenException('Student does not belong to your dojo.');
      }
      const req = await tx.beltPromotionRequest.create({
        data: {
          studentId: student.id,
          dojoId,
          fromBeltId: student.currentBeltId,
          toBeltId: dto.toBeltId,
          requestedBy: actor.userId,
          reviewNotes: dto.reviewNotes,
          status: 'PENDING',
        },
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        actorRole: actor.primaryRole,
        dojoScopeId: dojoId,
        action: 'BELT_PROMOTION_SUBMITTED',
        entityType: 'belt_promotion_requests',
        entityId: req.id,
      });
      return req;
    });
  }

  @Get('tournaments')
  listTournaments(@CurrentActor() actor: AuthenticatedActor) {
    return this.prisma.withRlsContext(actor.userId, (tx) =>
      tx.tournament.findMany({ orderBy: { startDate: 'asc' } }),
    );
  }

  @Post('tournaments/:id/registrations')
  registerStudentForTournament(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') tournamentId: string,
    @Body() dto: RegisterTournamentDto,
  ) {
    const dojoId = this.requireDojoScope(actor);
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const student = await tx.studentProfile.findUnique({ where: { id: dto.studentId } });
      if (!student || student.dojoId !== dojoId) {
        throw new ForbiddenException('Student does not belong to your dojo.');
      }
      return tx.tournamentRegistration.create({
        data: {
          tournamentId,
          categoryId: dto.categoryId,
          studentId: student.id,
          dojoId,
          submittedBy: actor.userId,
          status: 'SUBMITTED',
        },
      });
    });
  }

  @Get('reports')
  reports(@CurrentActor() actor: AuthenticatedActor) {
    const dojoId = this.requireDojoScope(actor);
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const [students, attendance, feeAgg] = await Promise.all([
        tx.studentProfile.count({ where: { dojoId } }),
        tx.attendanceRecord.count({ where: { dojoId } }),
        tx.studentFeeRecord.aggregate({
          where: { dojoId },
          _sum: { amountPaise: true, paidAmountPaise: true },
        }),
      ]);
      const t = await tx.studentFeeRecord.findFirst({ where: { dojoId } });
      if (!t && students === 0) {
        // Explicit no-op check keeping lint clean
      }
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        actorRole: actor.primaryRole,
        dojoScopeId: dojoId,
        action: 'DOJO_REPORT_GENERATED',
        entityType: 'reports',
      });
      return {
        dojoId,
        students,
        attendanceRecords: attendance,
        totalFeePaise: Number(feeAgg._sum.amountPaise ?? 0n),
        collectedFeePaise: Number(feeAgg._sum.paidAmountPaise ?? 0n),
      };
    });
  }
}
