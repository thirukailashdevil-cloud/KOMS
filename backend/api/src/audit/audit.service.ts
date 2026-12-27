import { Injectable } from '@nestjs/common';
import { KomsRole, Prisma } from '@prisma/client';

@Injectable()
export class AuditService {
  async record(
    tx: Prisma.TransactionClient,
    params: {
      actorUserId: string | null;
      actorRole: KomsRole | null;
      dojoScopeId?: string | null;
      action: string;
      entityType: string;
      entityId?: string | null;
      metadata?: Record<string, unknown>;
    },
  ): Promise<void> {
    await tx.auditLog.create({
      data: {
        actorUserId: params.actorUserId,
        actorRole: params.actorRole,
        dojoScopeId: params.dojoScopeId ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        metadata: (params.metadata ?? {}) as Prisma.InputJsonValue,
      },
    });
  }
}
