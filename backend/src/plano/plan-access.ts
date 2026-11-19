import { ForbiddenException } from '@nestjs/common';
import { PLANO_LIMITES, PlanoType } from './plano.config';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '../generated/prisma';
export async function limits(db: Pick<PrismaService, 'user'>, ownerId: string) {
  const user = await db.user.findUnique({ where: { id: ownerId } });
  if (!user) throw new ForbiddenException('Conta indisponivel.');
  const plan =
    user.planoExpiraEm && user.planoExpiraEm <= new Date()
      ? 'BASICO'
      : user.plano;
  return PLANO_LIMITES[plan as PlanoType] || PLANO_LIMITES.BASICO;
}
export function quota(count: number, max: number, resource: string) {
  if (max !== -1 && count >= max)
    throw new ForbiddenException(
      `Limite de ${max} ${resource} do plano atingido. Faca upgrade para adicionar mais.`,
    );
}
export async function feature(
  db: Pick<PrismaService, 'user'>,
  ownerId: string,
  name: 'clientes' | 'fotos' | 'lembretes',
) {
  if (!(await limits(db, ownerId))[name])
    throw new ForbiddenException(
      'Recurso disponivel a partir do plano Profissional.',
    );
}
export async function withPlan<T>(
  db: PrismaService,
  ownerId: string,
  action: (
    tx: Prisma.TransactionClient,
    plan: (typeof PLANO_LIMITES)[PlanoType],
  ) => Promise<T>,
): Promise<T> {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${ownerId} FOR UPDATE`;
    return action(tx, await limits(tx, ownerId));
  });
}
