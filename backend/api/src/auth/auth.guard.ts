import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { KomsRole, SeniorPermissionKey } from '@prisma/client';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { PrismaService } from '../prisma/prisma.service';
import {
  ALLOW_NON_ACTIVE_KEY,
  AuthenticatedActor,
  IS_PUBLIC_KEY,
  ROLES_KEY,
  SENIOR_PERM_KEY,
} from './auth.types';

@Injectable()
export class JwtTokenVerifierService {
  private jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

  async verifyAccessToken(token: string): Promise<{ sub: string; email?: string }> {
    const jwksUrl = process.env.SUPABASE_JWKS_URL;
    const issuer = process.env.SUPABASE_ISSUER;

    if (jwksUrl && issuer) {
      if (!this.jwks) {
        this.jwks = createRemoteJWKSet(new URL(jwksUrl));
      }
      const { payload } = await jwtVerify(token, this.jwks, {
        issuer,
        audience: 'authenticated',
      });
      if (!payload.sub || typeof payload.sub !== 'string') {
        throw new UnauthorizedException('Token missing subject.');
      }
      return {
        sub: payload.sub,
        email: typeof payload.email === 'string' ? payload.email : undefined,
      };
    }

    // Fallback for symmetric HS256 projects: verify directly via Supabase Auth /user endpoint
    const supabaseUrl = process.env.SUPABASE_URL;
    const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
    if (!supabaseUrl || !publishableKey) {
      throw new UnauthorizedException('Auth verification is not configured on the server.');
    }

    const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: publishableKey,
      },
    });
    if (!res.ok) {
      throw new UnauthorizedException('Invalid or expired session token.');
    }
    const user = (await res.json()) as { id?: string; email?: string };
    if (!user.id) {
      throw new UnauthorizedException('Invalid authenticated user response.');
    }
    return { sub: user.id, email: user.email };
  }
}

export function checkActorScope(
  actor: AuthenticatedActor,
  options: {
    allowNonActive?: boolean;
    requiredRoles?: KomsRole[];
    requiredSeniorPerm?: SeniorPermissionKey;
  },
): void {
  if (!options.allowNonActive && actor.accountStatus !== 'ACTIVE') {
    throw new ForbiddenException(`Account is ${actor.accountStatus}. Access denied.`);
  }

  if (options.requiredRoles && options.requiredRoles.length > 0) {
    const hasRole = options.requiredRoles.some((r) => actor.roles.includes(r));
    if (!hasRole) {
      throw new ForbiddenException('Insufficient role privileges for this action.');
    }
  }

  if (options.requiredSeniorPerm) {
    const isGrandMasterOrMaster =
      actor.roles.includes(KomsRole.GRAND_MASTER) ||
      (actor.roles.includes(KomsRole.MASTER) && Boolean(actor.activeMasterDojoId));
    const hasDelegatedPerm =
      actor.roles.includes(KomsRole.SENIOR) &&
      Boolean(actor.activeSeniorDojoId) &&
      actor.seniorPermissions.includes(options.requiredSeniorPerm);

    if (!isGrandMasterOrMaster && !hasDelegatedPerm) {
      throw new ForbiddenException(
        `Missing required delegated permission: ${options.requiredSeniorPerm}.`,
      );
    }
  }
}

export function resolvePrimaryRole(roles: KomsRole[]): KomsRole | null {
  if (roles.includes(KomsRole.GRAND_MASTER)) return KomsRole.GRAND_MASTER;
  if (roles.includes(KomsRole.MASTER)) return KomsRole.MASTER;
  if (roles.includes(KomsRole.SENIOR)) return KomsRole.SENIOR;
  if (roles.includes(KomsRole.STUDENT)) return KomsRole.STUDENT;
  return null;
}

@Injectable()
export class AuthScopeGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly verifier: JwtTokenVerifierService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<{
      headers: { authorization?: string };
      actor?: AuthenticatedActor;
    }>();

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Authentication token required.');
    }
    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw new UnauthorizedException('Empty bearer token.');
    }

    const verified = await this.verifier.verifyAccessToken(token);

    // Load trusted role, dojo assignment, and delegated permissions from DB (NEVER from JWT user_metadata)
    const actor = await this.prisma.withRlsContext(verified.sub, async (tx) => {
      const profile = await tx.userProfile.findUnique({
        where: { id: verified.sub },
        include: {
          roleAssignments: { where: { isActive: true } },
          masterAssignments: { where: { isActive: true }, take: 1 },
          seniorAssignments: {
            where: { isActive: true },
            include: { permissions: true },
            take: 1,
          },
          studentProfile: true,
        },
      });

      if (!profile) {
        throw new ForbiddenException('Account profile is not initialized.');
      }

      const roles = Array.from(new Set(profile.roleAssignments.map((r) => r.role)));
      const masterAssign = profile.masterAssignments[0] ?? null;
      const seniorAssign = profile.seniorAssignments[0] ?? null;

      return {
        userId: profile.id,
        email: profile.email,
        fullName: profile.fullName,
        accountStatus: profile.accountStatus,
        roles,
        primaryRole: resolvePrimaryRole(roles),
        activeMasterDojoId: masterAssign?.dojoId ?? null,
        activeSeniorAssignmentId: seniorAssign?.id ?? null,
        activeSeniorDojoId: seniorAssign?.dojoId ?? null,
        seniorPermissions: seniorAssign
          ? seniorAssign.permissions.map((p) => p.permissionKey)
          : [],
        studentProfileId: profile.studentProfile?.id ?? null,
        studentDojoId: profile.studentProfile?.dojoId ?? null,
      } satisfies AuthenticatedActor;
    });

    req.actor = actor;

    const allowNonActive = this.reflector.getAllAndOverride<boolean>(ALLOW_NON_ACTIVE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const requiredRoles = this.reflector.getAllAndOverride<KomsRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const requiredSeniorPerm = this.reflector.getAllAndOverride<SeniorPermissionKey>(
      SENIOR_PERM_KEY,
      [context.getHandler(), context.getClass()],
    );

    checkActorScope(actor, { allowNonActive, requiredRoles, requiredSeniorPerm });
    return true;
  }
}
