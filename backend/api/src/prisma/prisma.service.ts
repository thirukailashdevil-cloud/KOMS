import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    if (process.env.DATABASE_URL) {
      await this.$connect();
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  /**
   * Executes database operations inside a transaction with transaction-local
   * PostgreSQL RLS identity context derived strictly from a verified JWT subject.
   * Context resets automatically when the transaction finishes.
   */
  async withRlsContext<T>(
    verifiedUserId: string,
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('request.jwt.claim.sub', ${verifiedUserId}, true)`;
      return fn(tx);
    });
  }
}
