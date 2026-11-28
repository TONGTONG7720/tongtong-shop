import { prisma } from "@/lib/prisma";

export async function writeAdminLog(params: {
  userId: string;
  action: string;
  target: string;
  detail?: unknown;
  ip?: string | null;
}) {
  await prisma.adminLog.create({
    data: {
      userId: params.userId,
      action: params.action,
      target: params.target,
      detail: params.detail !== undefined ? (params.detail as object) : undefined,
      ip: params.ip ?? null,
    },
  });
}
