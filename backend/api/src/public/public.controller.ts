import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('public')
@Public()
@Controller('public')
export class PublicController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('home')
  async home() {
    const [organisation, upcomingEvents, announcements, activeDojosCount] = await Promise.all([
      this.prisma.organisation.findFirst(),
      this.prisma.event.findMany({
        where: { isPublic: true },
        orderBy: { eventDate: 'asc' },
        take: 6,
      }),
      this.prisma.announcement.findMany({
        where: {
          status: 'PUBLISHED',
          targets: { some: { targetType: 'PUBLIC' } },
        },
        orderBy: { publishedAt: 'desc' },
        take: 5,
      }),
      this.prisma.dojo.count({ where: { status: 'ACTIVE', isPublic: true } }),
    ]);

    return { organisation, activeDojosCount, upcomingEvents, announcements };
  }

  @Get('dojos')
  async listDojos() {
    return this.prisma.dojo.findMany({
      where: { status: 'ACTIVE', isPublic: true },
      select: {
        id: true,
        code: true,
        name: true,
        address: true,
        city: true,
        state: true,
        phone: true,
        description: true,
        trainingDays: true,
        trainingTime: true,
      },
      orderBy: { name: 'asc' },
    });
  }

  @Get('dojos/:dojoId')
  async getDojo(@Param('dojoId') dojoId: string) {
    const dojo = await this.prisma.dojo.findFirst({
      where: { id: dojoId, status: 'ACTIVE', isPublic: true },
      select: {
        id: true,
        code: true,
        name: true,
        address: true,
        city: true,
        state: true,
        postalCode: true,
        phone: true,
        email: true,
        description: true,
        trainingDays: true,
        trainingTime: true,
      },
    });
    if (!dojo) throw new NotFoundException('Approved public dojo not found.');
    return dojo;
  }

  @Get('events')
  listEvents() {
    return this.prisma.event.findMany({
      where: { isPublic: true },
      orderBy: { eventDate: 'asc' },
    });
  }

  @Get('training-levels')
  listTrainingLevels() {
    return this.prisma.beltLevel.findMany({ orderBy: { rankOrder: 'asc' } });
  }

  @Get('gallery')
  listGallery() {
    return this.prisma.mediaAsset.findMany({
      where: { isPublic: true, ownerType: 'GALLERY' },
      select: { id: true, objectPath: true, mimeType: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
  }
}
