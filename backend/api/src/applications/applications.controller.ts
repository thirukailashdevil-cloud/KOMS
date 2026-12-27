import { Body, Controller, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEmail, IsInt, IsOptional, IsString, IsUUID, Min, MinLength } from 'class-validator';
import { AuditService } from '../audit/audit.service';
import { Public } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';

export class StudentApplicationDto {
  @IsUUID() dojoId: string;
  @IsString() @MinLength(2) fullName: string;
  @IsEmail() email: string;
  @IsString() @MinLength(8) phone: string;
  @IsOptional() @IsString() dateOfBirth?: string;
  @IsOptional() @IsString() gender?: string;
  @IsOptional() @IsString() guardianName?: string;
  @IsOptional() @IsString() guardianPhone?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() notes?: string;
}

export class MasterApplicationDto {
  @IsUUID() applicantUserId: string;
  @IsUUID() requestedDojoId: string;
  @IsString() @MinLength(2) fullName: string;
  @IsString() @MinLength(8) phone: string;
  @Type(() => Number) @IsInt() @Min(0) yearsExperience: number;
  @IsOptional() @IsString() trainedBy?: string;
  @IsOptional() @IsString() qualifications?: string;
}

export class DojoApplicationDto {
  @IsUUID() organisationId: string;
  @IsString() @MinLength(2) proposedName: string;
  @IsString() @MinLength(5) address: string;
  @IsString() @MinLength(2) city: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() trainingDays?: string;
  @IsOptional() @IsString() trainingTime?: string;
  @IsString() @MinLength(2) proposedMasterName: string;
  @IsString() @MinLength(8) contactPhone: string;
  @IsEmail() contactEmail: string;
}

@ApiTags('applications')
@Controller('applications')
export class ApplicationsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Public()
  @Post('students')
  async submitStudentApplication(@Body() dto: StudentApplicationDto) {
    return this.prisma.$transaction(async (tx) => {
      const app = await tx.studentApplication.create({
        data: {
          dojoId: dto.dojoId,
          fullName: dto.fullName,
          email: dto.email.toLowerCase(),
          phone: dto.phone,
          dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : undefined,
          gender: dto.gender,
          guardianName: dto.guardianName,
          guardianPhone: dto.guardianPhone,
          address: dto.address,
          notes: dto.notes,
          status: 'PENDING',
        },
      });
      await this.audit.record(tx, {
        actorUserId: null,
        actorRole: null,
        dojoScopeId: dto.dojoId,
        action: 'STUDENT_APPLICATION_SUBMITTED',
        entityType: 'student_applications',
        entityId: app.id,
      });
      return app;
    });
  }

  @Post('masters')
  async submitMasterApplication(@Body() dto: MasterApplicationDto) {
    return this.prisma.$transaction(async (tx) => {
      const app = await tx.masterApplication.create({
        data: {
          applicantUserId: dto.applicantUserId,
          requestedDojoId: dto.requestedDojoId,
          fullName: dto.fullName,
          phone: dto.phone,
          yearsExperience: dto.yearsExperience,
          trainedBy: dto.trainedBy,
          qualifications: dto.qualifications,
          status: 'PENDING',
        },
      });
      await this.audit.record(tx, {
        actorUserId: dto.applicantUserId,
        actorRole: null,
        dojoScopeId: dto.requestedDojoId,
        action: 'MASTER_APPLICATION_SUBMITTED',
        entityType: 'master_applications',
        entityId: app.id,
      });
      return app;
    });
  }

  @Public()
  @Post('dojos')
  async submitDojoApplication(@Body() dto: DojoApplicationDto) {
    return this.prisma.$transaction(async (tx) => {
      const app = await tx.dojoApplication.create({
        data: {
          organisationId: dto.organisationId,
          proposedName: dto.proposedName,
          address: dto.address,
          city: dto.city,
          description: dto.description ?? '',
          trainingDays: dto.trainingDays ?? '',
          trainingTime: dto.trainingTime ?? '',
          proposedMasterName: dto.proposedMasterName,
          contactPhone: dto.contactPhone,
          contactEmail: dto.contactEmail.toLowerCase(),
          status: 'PENDING',
        },
      });
      await this.audit.record(tx, {
        actorUserId: null,
        actorRole: null,
        action: 'DOJO_APPLICATION_SUBMITTED',
        entityType: 'dojo_applications',
        entityId: app.id,
      });
      return app;
    });
  }
}
