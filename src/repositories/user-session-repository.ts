import { prisma, type PrismaClientOrTransaction } from "@/lib/prisma"
import type { UserModel, UserSessionModel } from "@/generated/prisma/models"

export type { UserSessionModel as UserSession }

export interface CreateUserSessionInput {
  userId: string
  jti: string
  expiresAt: Date
  ipAddress?: string | null
  userAgent?: string | null
}

export function createUserSession(input: CreateUserSessionInput, client: PrismaClientOrTransaction = prisma): Promise<UserSessionModel> {
  return client.userSession.create({
    data: {
      userId: input.userId,
      jti: input.jti,
      expiresAt: input.expiresAt,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent?.slice(0, 300) ?? null,
    },
  })
}

/** The session row + its user, only while the session is neither revoked
 * nor expired. The caller still has to check user.active. */
export function findLiveSessionByJti(
  jti: string,
  client: PrismaClientOrTransaction = prisma
): Promise<(UserSessionModel & { user: UserModel }) | null> {
  return client.userSession.findFirst({
    where: { jti, revokedAt: null, expiresAt: { gt: new Date() } },
    include: { user: true },
  })
}

export async function revokeSessionByJti(jti: string, client: PrismaClientOrTransaction = prisma): Promise<void> {
  await client.userSession.updateMany({ where: { jti, revokedAt: null }, data: { revokedAt: new Date() } })
}

/** Forced logout everywhere; `exceptJti` keeps the session making the call. */
export async function revokeAllSessionsForUser(
  userId: string,
  exceptJti?: string,
  client: PrismaClientOrTransaction = prisma
): Promise<void> {
  await client.userSession.updateMany({
    where: { userId, revokedAt: null, ...(exceptJti ? { jti: { not: exceptJti } } : {}) },
    data: { revokedAt: new Date() },
  })
}
