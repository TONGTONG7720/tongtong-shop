import { Prisma, prisma } from "@/lib/prisma";
import { getSetting } from "@/server/settings";
import { notifyAdmins } from "@/server/notify";
import { writeAdminLog } from "@/server/admin-log";

export class WithdrawalError extends Error {
  code: string;
  constructor(message: string, code = "WITHDRAWAL_ERROR") {
    super(message);
    this.code = code;
  }
}

export async function requestWithdrawal(params: {
  userId: string;
  amount: string | number;
  alipayAccount: string;
  realName: string;
}) {
  const affSettings = await getSetting("affiliate");
  const reqAmount = new Prisma.Decimal(params.amount);

  if (reqAmount.lte(0)) {
    throw new WithdrawalError("提现金额必须大于 0", "INVALID_AMOUNT");
  }
  if (reqAmount.lt(affSettings.minWithdrawAmount)) {
    throw new WithdrawalError(
      `最低提现金额为 ¥${affSettings.minWithdrawAmount}`,
      "BELOW_MIN_AMOUNT"
    );
  }

  const withdrawal = await prisma.$transaction(async (tx) => {
    const updatedRows = await tx.$executeRaw`
      UPDATE User
      SET commissionBalance = commissionBalance - ${reqAmount.toFixed(2)}
      WHERE id = ${params.userId} AND commissionBalance >= ${reqAmount.toFixed(2)}
    `;

    if (updatedRows === 0) {
      throw new WithdrawalError("可提现佣金余额不足", "INSUFFICIENT_BALANCE");
    }

    const pendingCount = await tx.withdrawal.count({
      where: { userId: params.userId, status: "PENDING" },
    });
    if (pendingCount > 0) {
      throw new WithdrawalError("您已有一笔待审核的提现申请", "PENDING_EXISTS");
    }

    const updatedUser = await tx.user.findUniqueOrThrow({
      where: { id: params.userId },
      select: { commissionBalance: true, email: true },
    });

    const created = await tx.withdrawal.create({
      data: {
        userId: params.userId,
        amount: reqAmount,
        alipayAccount: params.alipayAccount.trim(),
        realName: params.realName.trim(),
        status: "PENDING",
      },
    });

    await tx.commissionLog.create({
      data: {
        userId: params.userId,
        change: reqAmount.neg(),
        balanceAfter: updatedUser.commissionBalance,
        type: "WITHDRAW",
        refId: created.id,
      },
    });

    return { created, email: updatedUser.email };
  });

  await notifyAdmins("新提现申请", [
    `用户：${withdrawal.email}`,
    `金额：¥${reqAmount.toFixed(2)}`,
    `支付宝：${params.alipayAccount} (${params.realName})`,
  ]);

  return withdrawal.created;
}

export async function processWithdrawal(params: {
  withdrawalId: string;
  adminUserId: string;
  action: "APPROVE" | "REJECT";
  adminNote?: string;
  ip?: string | null;
}) {
  const result = await prisma.$transaction(async (tx) => {
    const w = await tx.withdrawal.findUnique({ where: { id: params.withdrawalId } });
    if (!w) {
      throw new WithdrawalError("提现记录不存在", "NOT_FOUND");
    }
    if (w.status !== "PENDING") {
      throw new WithdrawalError("该提现申请已处理", "ALREADY_PROCESSED");
    }

    if (params.action === "APPROVE") {
      const res = await tx.withdrawal.updateMany({
        where: { id: w.id, status: "PENDING" },
        data: {
          status: "PAID",
          adminNote: params.adminNote?.trim() || null,
          processedById: params.adminUserId,
          processedAt: new Date(),
        },
      });
      if (res.count === 0) {
        throw new WithdrawalError("该提现申请已处理", "ALREADY_PROCESSED");
      }
      return tx.withdrawal.findUniqueOrThrow({ where: { id: w.id } });
    }

    // REJECT: refund balance
    const res = await tx.withdrawal.updateMany({
      where: { id: w.id, status: "PENDING" },
      data: {
        status: "REJECTED",
        adminNote: params.adminNote?.trim() || null,
        processedById: params.adminUserId,
        processedAt: new Date(),
      },
    });
    if (res.count === 0) {
      throw new WithdrawalError("该提现申请已处理", "ALREADY_PROCESSED");
    }
    const updated = await tx.withdrawal.findUniqueOrThrow({ where: { id: w.id } });

    const user = await tx.user.update({
      where: { id: w.userId },
      data: {
        commissionBalance: { increment: w.amount },
      },
      select: { commissionBalance: true },
    });

    await tx.commissionLog.create({
      data: {
        userId: w.userId,
        change: w.amount,
        balanceAfter: user.commissionBalance,
        type: "WITHDRAW_REJECT",
        refId: w.id,
      },
    });

    return updated;
  });

  await writeAdminLog({
    userId: params.adminUserId,
    action: params.action === "APPROVE" ? "WITHDRAWAL_APPROVE" : "WITHDRAWAL_REJECT",
    target: params.withdrawalId,
    detail: { adminNote: params.adminNote },
    ip: params.ip,
  });

  return result;
}
