import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AllowNonActive, AuthenticatedActor, CurrentActor } from '../auth/auth.types';

@ApiTags('me')
@ApiBearerAuth()
@Controller('me')
export class MeController {
  @AllowNonActive()
  @Get()
  getMe(@CurrentActor() actor: AuthenticatedActor) {
    return {
      userId: actor.userId,
      email: actor.email,
      fullName: actor.fullName,
      accountStatus: actor.accountStatus,
      primaryRole: actor.primaryRole,
      roles: actor.roles,
      activeMasterDojoId: actor.activeMasterDojoId,
      activeSeniorDojoId: actor.activeSeniorDojoId,
      seniorPermissions: actor.seniorPermissions,
      studentProfileId: actor.studentProfileId,
      studentDojoId: actor.studentDojoId,
    };
  }

  @AllowNonActive()
  @Get('permissions')
  getPermissions(@CurrentActor() actor: AuthenticatedActor) {
    return {
      accountStatus: actor.accountStatus,
      roles: actor.roles,
      seniorPermissions: actor.seniorPermissions,
      canAccessGrandMaster:
        actor.accountStatus === 'ACTIVE' && actor.roles.includes('GRAND_MASTER'),
      canAccessMaster:
        actor.accountStatus === 'ACTIVE' &&
        actor.roles.includes('MASTER') &&
        Boolean(actor.activeMasterDojoId),
      canAccessSenior:
        actor.accountStatus === 'ACTIVE' &&
        actor.roles.includes('SENIOR') &&
        Boolean(actor.activeSeniorDojoId),
      canAccessStudent:
        actor.accountStatus === 'ACTIVE' &&
        actor.roles.includes('STUDENT') &&
        Boolean(actor.studentProfileId),
    };
  }
}
