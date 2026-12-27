import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DojoStatus, KomsRole } from '@prisma/client';
import { IsBoolean, IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { AuditService } from '../audit/audit.service';
import { AuthenticatedActor, CurrentActor, Roles } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';

class ReviewNotesDto {
  @IsOptional() @IsString() reviewNotes?: string;
}

class UpdateDojoStatusDto {
  @IsEnum(DojoStatus) status: DojoStatus;
  @IsOptional() @IsBoolean() isPublic?: boolean;
}

class CreateTournamentDto {
  @IsUUID() organisationId: string;
  @IsString() title: string;
  @IsString() description: string;
  @IsString() venue: string;
  @IsString() startDate: string;
  @IsString() endDate: string;
}

class CreateAnnouncementDto {
  @IsUUID() organisationId: string;
  @IsString() title: string;
  @IsString() body: string;
  @IsString() category: string;
  @IsOptional() @IsBoolean() publishNow?: boolean;
}

@ApiTags('grand-master')
@ApiBearerAuth()
@Roles(KomsRole.GRAND_MASTER)
@Controller('grand-master')
export class GrandMasterController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get('dashboard')
  async dashboard(@CurrentActor() actor: AuthenticatedActor) {
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const [
        totalDojos,
        activeDojos,
        pendingDojos,
        totalStudents,
        pendingMasterApps,
        pendingStudentApps,
        upcomingTournaments,
        feeSums,
        recentActivity,
      ] = await Promise.all([
        tx.dojo.count(),
        tx.dojo.count({ where: { status: 'ACTIVE' } }),
        tx.dojo.count({ where: { status: 'PENDING' } }),
        tx.studentProfile.count(),
        tx.masterApplication.count({ where: { status: 'PENDING' } }),
        tx.studentApplication.count({ where: { status: 'PENDING' } }),
        tx.tournament.count({ where: { status: { in: ['UPCOMING', 'OPEN'] } } }),
        tx.studentFeeRecord.aggregate({
          _sum: { amountPaise: true, paidAmountPaise: true },
        }),
        tx.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 15 }),
      ]);

      const totalFeePaise = Number(feeSums._sum.amountPaise ?? 0n);
      const collectedFeePaise = Number(feeSums._sum.paidAmountPaise ?? 0n);

      return {
        totalDojos,
        activeDojos,
        pendingDojos,
        totalStudents,
        pendingApprovals: pendingDojos + pendingMasterApps + pendingStudentApps,
        pendingMasterApps,
        pendingStudentApps,
        upcomingTournaments,
        feeSummary: {
          totalPaise: totalFeePaise,
          collectedPaise: collectedFeePaise,
          pendingPaise: totalFeePaise - collectedFeePaise,
        },
        recentActivity,
      };
    });
  }

  @Get('dojos')
  listDojos(@CurrentActor() actor: AuthenticatedActor, @Query('status') status?: DojoStatus) {
    return this.prisma.withRlsContext(actor.userId, (tx) =>
      tx.dojo.findMany({
        where: status ? { status } : undefined,
        include: {
          _count: { select: { students: true, seniorAssignments: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
    );
  }

  @Post('dojos/:dojoId/approve')
  async approveDojo(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('dojoId') dojoId: string,
  ) {
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const updated = await tx.dojo.update({
        where: { id: dojoId },
        data: { status: 'ACTIVE', isPublic: true, updatedBy: actor.userId },
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        actorRole: actor.primaryRole,
        dojoScopeId: dojoId,
        action: 'DOJO_APPROVED',
        entityType: 'dojos',
        entityId: dojoId,
      });
      return updated;
    });
  }

  @Post('dojos/:dojoId/reject')
  async rejectDojo(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('dojoId') dojoId: string,
    @Body() dto: ReviewNotesDto,
  ) {
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const updated = await tx.dojo.update({
        where: { id: dojoId },
        data: { status: 'REJECTED', isPublic: false, updatedBy: actor.userId },
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        actorRole: actor.primaryRole,
        dojoScopeId: dojoId,
        action: 'DOJO_REJECTED',
        entityType: 'dojos',
        entityId: dojoId,
        metadata: { notes: dto.reviewNotes ?? null },
      });
      return updated;
    });
  }

  @Post('dojos/:dojoId/status')
  async updateDojoStatus(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('dojoId') dojoId: string,
    @Body() dto: UpdateDojoStatusDto,
  ) {
    const isPublic = dto.status === 'ACTIVE' ? (dto.isPublic ?? true) : false;
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const updated = await tx.dojo.update({
        where: { id: dojoId },
        data: { status: dto.status, isPublic, updatedBy: actor.userId },
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        actorRole: actor.primaryRole,
        dojoScopeId: dojoId,
        action: 'DOJO_STATUS_CHANGED',
        entityType: 'dojos',
        entityId: dojoId,
        metadata: { status: dto.status, isPublic },
      });
      return updated;
    });
  }

  @Get('master-applications')
  listMasterApps(@CurrentActor() actor: AuthenticatedActor) {
    return this.prisma.withRlsContext(actor.userId, (tx) =>
      tx.masterApplication.findMany({ orderBy: { createdAt: 'desc' } }),
    );
  }

  @Post('master-applications/:id/approve')
  async approveMasterApp(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @Body() dto: ReviewNotesDto,
  ) {
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const app = await tx.masterApplication.findUnique({ where: { id } });
      if (!app) throw new NotFoundException('Master application not found.');
      if (app.status !== 'PENDING' && app.status !== 'CORRECTION_REQUESTED') {
        throw new BadRequestException(`Cannot approve application in status ${app.status}.`);
      }

      const updated = await tx.masterApplication.update({
        where: { id },
        data: {
          status: 'APPROVED',
          reviewNotes: dto.reviewNotes,
          reviewedBy: actor.userId,
          reviewedAt: new Date(),
        },
      });
      await tx.userProfile.update({
        where: { id: app.applicantUserId },
        data: { accountStatus: 'ACTIVE' },
      });
      await tx.userRoleAssignment.upsert({
        where: { id: app.id },
        create: {
          userId: app.applicantUserId,
          role: 'MASTER',
          dojoId: app.requestedDojoId,
          assignedBy: actor.userId,
          isActive: true,
        },
        update: { isActive: true },
      });
      await tx.dojoMasterAssignment.create({
        data: {
          dojoId: app.requestedDojoId,
          masterUserId: app.applicantUserId,
          assignedBy: actor.userId,
          isActive: true,
        },
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        actorRole: actor.primaryRole,
        dojoScopeId: app.requestedDojoId,
        action: 'MASTER_APPLICATION_APPROVED',
        entityType: 'master_applications',
        entityId: id,
      });
      return updated;
    });
  }

  @Post('master-applications/:id/reject')
  async rejectMasterApp(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
    @Body() dto: ReviewNotesDto,
  ) {
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const app = await tx.masterApplication.update({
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
        dojoScopeId: app.requestedDojoId,
        action: 'MASTER_APPLICATION_REJECTED',
        entityType: 'master_applications',
        entityId: id,
      });
      return app;
    });
  }

  @Get('students')
  listStudents(
    @CurrentActor() actor: AuthenticatedActor,
    @Query('dojoId') dojoId?: string,
  ) {
    return this.prisma.withRlsContext(actor.userId, (tx) =>
      tx.studentProfile.findMany({
        where: dojoId ? { dojoId } : undefined,
        select: {
          id: true,
          memberId: true,
          dojoId: true,
          status: true,
          joiningDate: true,
          dojo: { select: { name: true, code: true } },
          currentBelt: { select: { beltName: true, kyuDanLabel: true, colorHex: true } },
          user: { select: { fullName: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
    );
  }

  /** Sensitive individual student drill-down — writes mandatory audit entry */
  @Get('students/:id')
  async drillDownStudent(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
  ) {
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const student = await tx.studentProfile.findUnique({
        where: { id },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
              phone: true,
              accountStatus: true,
            },
          },
          dojo: { select: { id: true, name: true, code: true } },
          currentBelt: true,
          beltHistory: { orderBy: { awardedDate: 'desc' } },
          achievements: { orderBy: { awardedDate: 'desc' } },
        },
      });
      if (!student) throw new NotFoundException('Student not found.');
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        actorRole: actor.primaryRole,
        dojoScopeId: student.dojoId,
        action: 'STUDENT_PROFILE_DRILLDOWN',
        entityType: 'student_profiles',
        entityId: student.id,
      });
      return student;
    });
  }

  @Get('seniors')
  listSeniors(@CurrentActor() actor: AuthenticatedActor) {
    return this.prisma.withRlsContext(actor.userId, (tx) =>
      tx.seniorAssignment.findMany({
        include: {
          seniorUser: { select: { fullName: true, email: true, accountStatus: true } },
          dojo: { select: { name: true, code: true } },
          permissions: true,
        },
        orderBy: { assignedAt: 'desc' },
      }),
    );
  }

  @Get('approvals')
  async listApprovals(@CurrentActor() actor: AuthenticatedActor) {
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const [dojoApps, masterApps, beltPromotions] = await Promise.all([
        tx.dojoApplication.findMany({ where: { status: 'PENDING' }, orderBy: { createdAt: 'desc' } }),
        tx.masterApplication.findMany({ where: { status: 'PENDING' }, orderBy: { createdAt: 'desc' } }),
        tx.beltPromotionRequest.findMany({ where: { status: 'PENDING' }, orderBy: { createdAt: 'desc' } }),
      ]);
      return { dojoApps, masterApps, beltPromotions };
    });
  }

  @Post('belt-promotions/:id/approve')
  async approveBeltPromotion(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') id: string,
  ) {
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const req = await tx.beltPromotionRequest.findUnique({ where: { id } });
      if (!req || req.status !== 'PENDING') {
        throw new BadRequestException('Pending belt promotion request not found.');
      }
      const updated = await tx.beltPromotionRequest.update({
        where: { id },
        data: { status: 'APPROVED', reviewedBy: actor.userId, reviewedAt: new Date() },
      });
      await tx.studentProfile.update({
        where: { id: req.studentId },
        data: { currentBeltId: req.toBeltId, updatedBy: actor.userId },
      });
      await tx.studentBeltHistory.create({
        data: {
          studentId: req.studentId,
          dojoId: req.dojoId,
          beltLevelId: req.toBeltId,
          awardedDate: new Date(),
          approvedBy: actor.userId,
          notes: req.reviewNotes,
        },
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        actorRole: actor.primaryRole,
        dojoScopeId: req.dojoId,
        action: 'BELT_PROMOTION_APPROVED',
        entityType: 'belt_promotion_requests',
        entityId: id,
      });
      return updated;
    });
  }

  @Post('tournaments')
  createTournament(
    @CurrentActor() actor: AuthenticatedActor,
    @Body() dto: CreateTournamentDto,
  ) {
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const created = await tx.tournament.create({
        data: {
          organisationId: dto.organisationId,
          title: dto.title,
          description: dto.description,
          venue: dto.venue,
          startDate: new Date(dto.startDate),
          endDate: new Date(dto.endDate),
          createdBy: actor.userId,
        },
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        actorRole: actor.primaryRole,
        action: 'TOURNAMENT_CREATED',
        entityType: 'tournaments',
        entityId: created.id,
      });
      return created;
    });
  }

  @Post('announcements')
  createAnnouncement(
    @CurrentActor() actor: AuthenticatedActor,
    @Body() dto: CreateAnnouncementDto,
  ) {
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const created = await tx.announcement.create({
        data: {
          organisationId: dto.organisationId,
          title: dto.title,
          body: dto.body,
          category: dto.category,
          status: dto.publishNow ? 'PUBLISHED' : 'DRAFT',
          publishedAt: dto.publishNow ? new Date() : null,
          authorId: actor.userId,
        },
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        actorRole: actor.primaryRole,
        action: 'ANNOUNCEMENT_CREATED',
        entityType: 'announcements',
        entityId: created.id,
      });
      return created;
    });
  }

  @Get('reports')
  async reports(@CurrentActor() actor: AuthenticatedActor) {
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const [dojoCount, studentCount, attendanceCount, feeAgg] = await Promise.all([
        tx.dojo.count(),
        tx.studentProfile.count(),
        tx.attendanceRecord.count(),
        tx.studentFeeRecord.aggregate({ _sum: { amountPaise: true, paidAmountPaise: true } }),
      ]);
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        actorRole: actor.primaryRole,
        action: 'REPORT_GENERATED',
        entityType: 'reports',
      });
      return {
        generatedAt: new Date().toISOString(),
        dojoCount,
        studentCount,
        attendanceCount,
        totalFeePaise: Number(feeAgg._sum.amountPaise ?? 0n),
        collectedFeePaise: Number(feeAgg._sum.paidAmountPaise ?? 0n),
      };
    });
  }
}
