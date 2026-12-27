import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsString, Max, Min } from 'class-validator';
import { randomUUID } from 'crypto';
import { AuthenticatedActor, CurrentActor } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';

class DeviceTokenDto {
  @IsString() token: string;
}

class MediaUploadUrlDto {
  @IsIn(['avatars', 'dojo-media', 'certificates', 'documents']) bucket: string;
  @IsIn(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']) mimeType: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(5242880) sizeBytes: number;
}

@ApiTags('common')
@ApiBearerAuth()
@Controller()
export class CommonController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('common/announcements')
  announcements(@CurrentActor() actor: AuthenticatedActor) {
    return this.prisma.withRlsContext(actor.userId, (tx) =>
      tx.announcement.findMany({
        where: { status: 'PUBLISHED' },
        orderBy: { publishedAt: 'desc' },
        take: 25,
      }),
    );
  }

  @Get('common/events')
  events(@CurrentActor() actor: AuthenticatedActor) {
    return this.prisma.withRlsContext(actor.userId, (tx) =>
      tx.event.findMany({ orderBy: { eventDate: 'asc' }, take: 25 }),
    );
  }

  @Get('common/notifications')
  notifications(@CurrentActor() actor: AuthenticatedActor) {
    return this.prisma.withRlsContext(actor.userId, (tx) =>
      tx.notification.findMany({
        where: { userId: actor.userId },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
    );
  }

  @Post('common/device-tokens')
  registerDeviceToken(@CurrentActor() actor: AuthenticatedActor, @Body() dto: DeviceTokenDto) {
    return this.prisma.withRlsContext(actor.userId, (tx) =>
      tx.deviceToken.upsert({
        where: { token: dto.token },
        create: { userId: actor.userId, token: dto.token, platform: 'ANDROID' },
        update: { userId: actor.userId },
      }),
    );
  }

  @Delete('common/device-tokens/:id')
  removeDeviceToken(@CurrentActor() actor: AuthenticatedActor, @Param('id') id: string) {
    return this.prisma.withRlsContext(actor.userId, (tx) =>
      tx.deviceToken.deleteMany({ where: { id, userId: actor.userId } }),
    );
  }

  /** Generates a validated private Storage upload object path (never trusts client filename). */
  @Post('media/upload-url')
  async createUploadUrl(@CurrentActor() actor: AuthenticatedActor, @Body() dto: MediaUploadUrlDto) {
    const extMap: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'application/pdf': 'pdf',
    };
    const ext = extMap[dto.mimeType];
    if (!ext) throw new BadRequestException('Unsupported MIME type.');

    const scopeFolder = actor.activeMasterDojoId ?? actor.studentDojoId ?? actor.userId;
    const objectPath = `${scopeFolder}/${randomUUID()}.${ext}`;

    const supabaseUrl = process.env.SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceRoleKey) {
      return {
        bucket: dto.bucket,
        objectPath,
        signedUrl: null,
        message: 'Private Storage signing requires SUPABASE_SERVICE_ROLE_KEY in Render secrets.',
      };
    }

    const res = await fetch(
      `${supabaseUrl}/storage/v1/object/upload/sign/${dto.bucket}/${objectPath}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${serviceRoleKey}`,
          apikey: serviceRoleKey,
          'Content-Type': 'application/json',
        },
      },
    );
    if (!res.ok) {
      throw new BadRequestException('Unable to generate signed upload URL.');
    }
    const data = (await res.json()) as { url?: string };
    return {
      bucket: dto.bucket,
      objectPath,
      signedUrl: data.url ? `${supabaseUrl}/storage/v1${data.url}` : null,
    };
  }
}
