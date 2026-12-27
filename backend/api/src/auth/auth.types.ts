import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { AccountStatus, KomsRole, SeniorPermissionKey } from '@prisma/client';

export const IS_PUBLIC_KEY = 'koms:isPublic';
export const ROLES_KEY = 'koms:roles';
export const SENIOR_PERM_KEY = 'koms:seniorPermission';
export const ALLOW_NON_ACTIVE_KEY = 'koms:allowNonActive';

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
export const AllowNonActive = () => SetMetadata(ALLOW_NON_ACTIVE_KEY, true);
export const Roles = (...roles: KomsRole[]) => SetMetadata(ROLES_KEY, roles);
export const RequireSeniorPermission = (permission: SeniorPermissionKey) =>
  SetMetadata(SENIOR_PERM_KEY, permission);

export interface AuthenticatedActor {
  userId: string;
  email: string;
  fullName: string;
  accountStatus: AccountStatus;
  roles: KomsRole[];
  primaryRole: KomsRole | null;
  activeMasterDojoId: string | null;
  activeSeniorAssignmentId: string | null;
  activeSeniorDojoId: string | null;
  seniorPermissions: SeniorPermissionKey[];
  studentProfileId: string | null;
  studentDojoId: string | null;
}

export const CurrentActor = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedActor => {
    const request = ctx.switchToHttp().getRequest<{ actor: AuthenticatedActor }>();
    return request.actor;
  },
);
