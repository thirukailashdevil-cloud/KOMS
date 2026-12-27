import { ForbiddenException } from '@nestjs/common';
import { AccountStatus, KomsRole, SeniorPermissionKey } from '@prisma/client';
import { checkActorScope } from './auth.guard';
import { AuthenticatedActor } from './auth.types';

function makeActor(overrides: Partial<AuthenticatedActor>): AuthenticatedActor {
  return {
    userId: 'u-1',
    email: 'test@koms.local',
    fullName: 'Test User',
    accountStatus: AccountStatus.ACTIVE,
    roles: [],
    primaryRole: null,
    activeMasterDojoId: null,
    activeSeniorAssignmentId: null,
    activeSeniorDojoId: null,
    seniorPermissions: [],
    studentProfileId: null,
    studentDojoId: null,
    ...overrides,
  };
}

describe('Auth scope guards', () => {
  it('blocks pending or suspended accounts on protected endpoints', () => {
    const pending = makeActor({
      accountStatus: AccountStatus.PENDING_APPROVAL,
      roles: [KomsRole.STUDENT],
    });
    expect(() => checkActorScope(pending, { requiredRoles: [KomsRole.STUDENT] })).toThrow(
      ForbiddenException,
    );
  });

  it('blocks Senior with zero permissions from ATTENDANCE_MARK', () => {
    const seniorZero = makeActor({
      roles: [KomsRole.SENIOR],
      activeSeniorDojoId: 'dojo-a',
      seniorPermissions: [],
    });
    expect(() =>
      checkActorScope(seniorZero, {
        requiredRoles: [KomsRole.SENIOR],
        requiredSeniorPerm: SeniorPermissionKey.ATTENDANCE_MARK,
      }),
    ).toThrow(ForbiddenException);
  });

  it('allows Senior with explicit ATTENDANCE_MARK permission', () => {
    const seniorMark = makeActor({
      roles: [KomsRole.SENIOR],
      activeSeniorDojoId: 'dojo-a',
      seniorPermissions: [SeniorPermissionKey.ATTENDANCE_MARK],
    });
    expect(() =>
      checkActorScope(seniorMark, {
        requiredRoles: [KomsRole.SENIOR],
        requiredSeniorPerm: SeniorPermissionKey.ATTENDANCE_MARK,
      }),
    ).not.toThrow();
  });

  it('blocks Student from Master routes', () => {
    const student = makeActor({
      roles: [KomsRole.STUDENT],
      studentProfileId: 's-1',
      studentDojoId: 'dojo-a',
    });
    expect(() => checkActorScope(student, { requiredRoles: [KomsRole.MASTER] })).toThrow(
      ForbiddenException,
    );
  });

  it('blocks Senior with ATTENDANCE_MARK from STUDENT_VIEW when not granted', () => {
    const seniorMarkOnly = makeActor({
      roles: [KomsRole.SENIOR],
      activeSeniorDojoId: 'dojo-a',
      seniorPermissions: [SeniorPermissionKey.ATTENDANCE_MARK],
    });
    expect(() =>
      checkActorScope(seniorMarkOnly, {
        requiredRoles: [KomsRole.SENIOR],
        requiredSeniorPerm: SeniorPermissionKey.STUDENT_VIEW,
      }),
    ).toThrow(ForbiddenException);
  });
});
