import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { KomsRole } from '@prisma/client';
import { IsOptional, IsString } from 'class-validator';
import { AuthenticatedActor, CurrentActor, Roles } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { QrPassService } from '../qr/qr-pass.service';

class UpdateStudentProfileDto {
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() whatsapp?: string;
  @IsOptional() @IsString() address?: string;
}

/**
 * STRICT SELF-ONLY STUDENT PORTAL.
 * Never accepts a client-provided student_id to select another student.
 */
@ApiTags('student')
@ApiBearerAuth()
@Roles(KomsRole.STUDENT)
@Controller('student')
export class StudentController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly qrPass: QrPassService,
  ) {}

  private requireSelf(actor: AuthenticatedActor): { studentId: string; dojoId: string } {
    if (!actor.studentProfileId || !actor.studentDojoId) {
      throw new ForbiddenException('No active student profile linked to this account.');
    }
    return { studentId: actor.studentProfileId, dojoId: actor.studentDojoId };
  }

  @Get('dashboard')
  async dashboard(@CurrentActor() actor: AuthenticatedActor) {
    const { studentId, dojoId } = this.requireSelf(actor);
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const [profile, attendance, fees, achievements, announcements] = await Promise.all([
        tx.studentProfile.findUnique({
          where: { id: studentId },
          include: {
            user: { select: { fullName: true, email: true, phone: true } },
            dojo: { select: { id: true, name: true, city: true, trainingDays: true, trainingTime: true } },
            currentBelt: true,
          },
        }),
        tx.attendanceRecord.findMany({ where: { studentId } }),
        tx.studentFeeRecord.findMany({ where: { studentId } }),
        tx.achievement.findMany({ where: { studentId }, orderBy: { awardedDate: 'desc' }, take: 5 }),
        tx.announcement.findMany({
          where: {
            status: 'PUBLISHED',
            OR: [{ dojoId }, { targets: { some: { targetType: { in: ['ALL', 'PUBLIC'] } } } }],
          },
          orderBy: { publishedAt: 'desc' },
          take: 5,
        }),
      ]);

      const presentCount = attendance.filter((a) => a.status === 'PRESENT' || a.status === 'LATE').length;
      const attendancePercent = attendance.length > 0 ? Math.round((presentCount / attendance.length) * 100) : 0;
      const totalDuePaise = fees.reduce((acc, f) => acc + Number(f.amountPaise - f.paidAmountPaise), 0);

      return {
        profile,
        attendancePercent,
        totalSessions: attendance.length,
        pendingFeePaise: totalDuePaise,
        achievements,
        announcements,
      };
    });
  }

  @Get('profile')
  getProfile(@CurrentActor() actor: AuthenticatedActor) {
    const { studentId } = this.requireSelf(actor);
    return this.prisma.withRlsContext(actor.userId, (tx) =>
      tx.studentProfile.findUnique({
        where: { id: studentId },
        include: {
          user: {
            select: {
              fullName: true,
              email: true,
              phone: true,
              whatsapp: true,
              dateOfBirth: true,
              gender: true,
              bloodGroup: true,
              address: true,
            },
          },
          dojo: { select: { id: true, name: true, address: true, phone: true } },
          currentBelt: true,
        },
      }),
    );
  }

  @Patch('profile')
  updateProfile(@CurrentActor() actor: AuthenticatedActor, @Body() dto: UpdateStudentProfileDto) {
    this.requireSelf(actor);
    return this.prisma.withRlsContext(actor.userId, (tx) =>
      tx.userProfile.update({
        where: { id: actor.userId },
        data: { phone: dto.phone, whatsapp: dto.whatsapp, address: dto.address },
        select: { id: true, fullName: true, phone: true, whatsapp: true, address: true },
      }),
    );
  }

  @Get('dojo')
  getDojo(@CurrentActor() actor: AuthenticatedActor) {
    const { dojoId } = this.requireSelf(actor);
    return this.prisma.withRlsContext(actor.userId, (tx) =>
      tx.dojo.findUnique({
        where: { id: dojoId },
        select: {
          id: true,
          code: true,
          name: true,
          address: true,
          city: true,
          phone: true,
          description: true,
          trainingDays: true,
          trainingTime: true,
        },
      }),
    );
  }

  @Get('attendance')
  getAttendance(@CurrentActor() actor: AuthenticatedActor) {
    const { studentId } = this.requireSelf(actor);
    return this.prisma.withRlsContext(actor.userId, (tx) =>
      tx.attendanceRecord.findMany({
        where: { studentId },
        include: { session: true },
        orderBy: { recordedAt: 'desc' },
      }),
    );
  }

  @Get('fees')
  getFees(@CurrentActor() actor: AuthenticatedActor) {
    const { studentId } = this.requireSelf(actor);
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const rows = await tx.studentFeeRecord.findMany({
        where: { studentId },
        orderBy: { dueDate: 'desc' },
      });
      return rows.map((f) => ({
        ...f,
        amountPaise: Number(f.amountPaise),
        paidAmountPaise: Number(f.paidAmountPaise),
      }));
    });
  }

  @Get('belt-progress')
  getBeltProgress(@CurrentActor() actor: AuthenticatedActor) {
    const { studentId } = this.requireSelf(actor);
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const [profile, levels, history, pendingRequests] = await Promise.all([
        tx.studentProfile.findUnique({ where: { id: studentId }, include: { currentBelt: true } }),
        tx.beltLevel.findMany({ orderBy: { rankOrder: 'asc' } }),
        tx.studentBeltHistory.findMany({ where: { studentId }, orderBy: { awardedDate: 'desc' } }),
        tx.beltPromotionRequest.findMany({ where: { studentId }, orderBy: { createdAt: 'desc' } }),
      ]);
      return { currentBelt: profile?.currentBelt ?? null, levels, history, pendingRequests };
    });
  }

  @Get('tournaments')
  getTournaments(@CurrentActor() actor: AuthenticatedActor) {
    const { studentId } = this.requireSelf(actor);
    return this.prisma.withRlsContext(actor.userId, async (tx) => {
      const [available, myRegistrations] = await Promise.all([
        tx.tournament.findMany({ where: { isPublic: true }, orderBy: { startDate: 'asc' } }),
        tx.tournamentRegistration.findMany({
          where: { studentId },
          include: { tournament: true },
          orderBy: { createdAt: 'desc' },
        }),
      ]);
      return { available, myRegistrations };
    });
  }

  @Post('tournaments/:id/register')
  registerTournament(
    @CurrentActor() actor: AuthenticatedActor,
    @Param('id') tournamentId: string,
  ) {
    const { studentId, dojoId } = this.requireSelf(actor);
    return this.prisma.withRlsContext(actor.userId, (tx) =>
      tx.tournamentRegistration.create({
        data: {
          tournamentId,
          studentId,
          dojoId,
          submittedBy: actor.userId,
          status: 'SUBMITTED',
        },
      }),
    );
  }

  @Get('achievements')
  getAchievements(@CurrentActor() actor: AuthenticatedActor) {
    const { studentId } = this.requireSelf(actor);
    return this.prisma.withRlsContext(actor.userId, (tx) =>
      tx.achievement.findMany({ where: { studentId }, orderBy: { awardedDate: 'desc' } }),
    );
  }

  @Get('events')
  getEvents(@CurrentActor() actor: AuthenticatedActor) {
    const { dojoId } = this.requireSelf(actor);
    return this.prisma.withRlsContext(actor.userId, (tx) =>
      tx.event.findMany({
        where: { OR: [{ isPublic: true }, { dojoId }] },
        orderBy: { eventDate: 'asc' },
      }),
    );
  }

  @Get('announcements')
  getAnnouncements(@CurrentActor() actor: AuthenticatedActor) {
    const { dojoId } = this.requireSelf(actor);
    return this.prisma.withRlsContext(actor.userId, (tx) =>
      tx.announcement.findMany({
        where: {
          status: 'PUBLISHED',
          OR: [{ dojoId }, { targets: { some: { targetType: { in: ['ALL', 'PUBLIC'] } } } }],
        },
        orderBy: { publishedAt: 'desc' },
      }),
    );
  }

  /** Issues a short-lived (120s) HMAC-signed QR token with single-use replay nonce */
  @Get('pass')
  async getPass(@CurrentActor() actor: AuthenticatedActor) {
    const { studentId, dojoId } = this.requireSelf(actor);
    const issued = this.qrPass.issuePass(studentId, dojoId);
    await this.prisma.withRlsContext(actor.userId, (tx) =>
      tx.qrPassNonce.create({
        data: {
          nonce: issued.payload.nonce,
          studentId,
          dojoId,
          expiresAt: new Date(issued.expiresAt),
        },
      }),
    );
    return { token: issued.token, expiresAt: issued.expiresAt };
  }
}
