import { prisma } from "@/lib/prisma";
import { redis } from "@/lib/redis";
import { createCommissionForCompletedOrder } from "@/server/affiliate";
import { createNewApiRedemption } from "@/server/newapi";
import {
  notifyAdmins,
  sendOrderDeliveryEmail,
  sendSeatExpiryReminderEmail,
} from "@/server/notify";
import { markPaid } from "@/server/orders";
import {
  releaseCryptoAmountLock,
  verifyCryptoOrderPayment,
} from "@/server/payments/crypto";
import { releaseQrAmountLock } from "@/server/payments/qrpay";
import { getSetting } from "@/server/settings";
import { syncPricesFromAiprice } from "@/server/price-sync";
import { syncUpstreamStock } from "@/server/stock-monitor";
import { getSupplierAdapter } from "@/server/suppliers";
import { fulfillViaSmartUpstream } from "@/server/upstream";

export async function expirePendingOrders(now = new Date()): Promise<number> {
  const candidates = await prisma.order.findMany({
    where: {
      status: "PENDING",
      expiresAt: { lte: now },
    },
    select: { id: true, payChannel: true, productSnapshot: true },
    take: 100,
  });

  let expiredCount = 0;
  for (const item of candidates) {
    const didExpire = await prisma.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({
        where: { id: item.id, status: "PENDING" },
        data: { status: "EXPIRED" },
      });
      if (updated.count === 0) return false;

      await tx.cardKey.updateMany({
        where: { orderId: item.id, status: "LOCKED" },
        data: {
          status: "AVAILABLE",
          orderId: null,
          lockedUntil: null,
        },
      });

      await tx.sharedSeat.updateMany({
        where: { orderId: item.id, status: "PENDING" },
        data: { status: "RELEASED" },
      });

      return true;
    });
    if (didExpire) {
      expiredCount++;
      if (item.payChannel.startsWith("usdt_")) {
        await releaseCryptoAmountLock(item.productSnapshot as Record<string, unknown>);
      } else if (item.payChannel === "alipay" || item.payChannel === "wxpay") {
        await releaseQrAmountLock(item.productSnapshot as Record<string, unknown>);
      }
    }
  }

  return expiredCount;
}

export async function unfreezeCommissions(now = new Date()): Promise<number> {
  const due = await prisma.commission.findMany({
    where: {
      status: "FROZEN",
      unfreezeAt: { lte: now },
    },
    take: 100,
  });

  let count = 0;
  for (const comm of due) {
    const ok = await prisma.$transaction(async (tx) => {
      const updated = await tx.commission.updateMany({
        where: { id: comm.id, status: "FROZEN" },
        data: { status: "AVAILABLE" },
      });
      if (updated.count === 0) return false;

      const user = await tx.user.update({
        where: { id: comm.agentId },
        data: {
          commissionBalance: { increment: comm.amount },
        },
        select: { commissionBalance: true },
      });

      await tx.commissionLog.create({
        data: {
          userId: comm.agentId,
          change: comm.amount,
          balanceAfter: user.commissionBalance,
          type: "UNFREEZE",
          refId: comm.id,
        },
      });

      return true;
    });
    if (ok) count++;
  }

  return count;
}

export async function expireSharedSeats(now = new Date()): Promise<number> {
  const res = await prisma.sharedSeat.updateMany({
    where: {
      status: "ACTIVE",
      endAt: { lte: now },
    },
    data: { status: "EXPIRED" },
  });
  return res.count;
}

export async function sendSeatExpiryReminders(now = new Date()): Promise<number> {
  const threeDaysLater = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
  const seats = await prisma.sharedSeat.findMany({
    where: {
      status: "ACTIVE",
      remindedAt: null,
      endAt: {
        gt: now,
        lte: threeDaysLater,
      },
    },
    select: { id: true },
    take: 50,
  });

  let sentCount = 0;
  for (const s of seats) {
    const ok = await sendSeatExpiryReminderEmail(s.id).catch(() => false);
    if (ok) {
      await prisma.sharedSeat.update({
        where: { id: s.id },
        data: { remindedAt: now },
      });
      sentCount++;
    }
  }
  return sentCount;
}

export async function alertExpiringSharedAccounts(now = new Date()): Promise<number> {
  const sevenDaysLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const accounts = await prisma.sharedAccount.findMany({
    where: {
      status: "ACTIVE",
      reminderSent: false,
      expiresAt: { lte: sevenDaysLater },
    },
    include: { product: { select: { name: true } } },
    take: 50,
  });

  for (const acc of accounts) {
    await notifyAdmins("共享账号即将到期", [
      `商品：${acc.product.name}`,
      `账号：${acc.username}`,
      `到期时间：${acc.expiresAt.toISOString().slice(0, 10)}`,
    ]);
    await prisma.sharedAccount.update({
      where: { id: acc.id },
      data: { reminderSent: true },
    });
  }
  return accounts.length;
}

export async function processPendingDeliveries(): Promise<number> {
  const orders = await prisma.order.findMany({
    where: {
      status: "PROCESSING",
      needsAttention: false,
      deliveryType: { in: ["NEWAPI", "MANUAL", "CARD"] },
    },
    include: {
      sku: { include: { product: true } },
    },
    take: 50,
  });

  let processed = 0;
  const now = new Date();
  const affSettings = await getSetting("affiliate");

  for (const order of orders) {
    if (order.deliveryType === "CARD") {
      if (order.retryCount >= 2) continue;
      const res = await fulfillViaSmartUpstream(order.id).catch(() => null);
      if (res?.ok) {
        processed++;
      } else {
        const nextRetry = order.retryCount + 1;
        await prisma.order.update({
          where: { id: order.id },
          data: {
            retryCount: nextRetry,
            needsAttention: nextRetry >= 2,
          },
        });
      }
      continue;
    }

    if (order.deliveryType === "NEWAPI") {
      if (order.retryCount >= 3) continue;
      const newapiConfig = await getSetting("newapi");
      try {
        const codes = await createNewApiRedemption({
          config: newapiConfig,
          name: order.orderNo,
          quota: order.sku.newapiQuota ?? 500000,
          count: order.quantity,
        });
        await prisma.$transaction(async (tx) => {
          const updated = await tx.order.update({
            where: { id: order.id },
            data: {
              status: "COMPLETED",
              deliveryContent: codes.join("\n"),
              supplierStatus: "success",
              completedAt: now,
            },
          });
          await createCommissionForCompletedOrder(tx, updated.id, affSettings);
        });
        await sendOrderDeliveryEmail(order.id).catch(() => {});
        processed++;
      } catch (err) {
        const nextRetry = order.retryCount + 1;
        const exhausted = nextRetry >= 3;
        await prisma.order.update({
          where: { id: order.id },
          data: {
            retryCount: nextRetry,
            needsAttention: exhausted,
            status: exhausted ? "FAILED" : "PROCESSING",
            supplierStatus: err instanceof Error ? err.message.slice(0, 190) : "RETRY_ERROR",
          },
        });
        if (exhausted) {
          await notifyAdmins("New-API 兑换码生成重试失败", [
            `订单号：${order.orderNo}`,
            `已重试 ${nextRetry} 次，请人工处理`,
          ]);
        }
      }
      continue;
    }

    if (order.deliveryType === "MANUAL" && order.supplierOrderId) {
      const adapter = getSupplierAdapter(order.sku.product.supplierKey);
      if (!adapter || adapter.key === "manual") continue;
      try {
        const cfg = (order.sku.product.supplierConfig as Record<string, unknown>) ?? {};
        const q = await adapter.query(order.supplierOrderId, cfg);
        if (q.status === "success") {
          await prisma.$transaction(async (tx) => {
            const updated = await tx.order.update({
              where: { id: order.id },
              data: {
                status: "COMPLETED",
                receipt: q.receipt ?? "供应商已完成开通",
                supplierStatus: "success",
                completedAt: now,
              },
            });
            await createCommissionForCompletedOrder(tx, updated.id, affSettings);
          });
          await sendOrderDeliveryEmail(order.id).catch(() => {});
          processed++;
        } else if (q.status === "failed") {
          await prisma.order.update({
            where: { id: order.id },
            data: {
              status: "FAILED",
              needsAttention: true,
              supplierStatus: "failed",
            },
          });
          await notifyAdmins("上游供应商代充失败", [`订单号：${order.orderNo}`]);
        }
      } catch {
        // Keep processing for next poll
      }
    }
  }

  return processed;
}

export async function pollPendingCryptoOrders(now = new Date()): Promise<number> {
  const cryptoCfg = await getSetting("cryptoPay");
  if (!cryptoCfg.enabled) return 0;

  const pendingOrders = await prisma.order.findMany({
    where: {
      status: "PENDING",
      payChannel: { in: ["usdt_trc20", "usdt_bep20"] },
      expiresAt: { gt: now },
    },
    orderBy: { createdAt: "asc" },
    take: 30,
  });

  let paidCount = 0;
  for (const order of pendingOrders) {
    const res = await verifyCryptoOrderPayment(cryptoCfg, order);
    if (!res.paid) continue;

    try {
      const outcome = await markPaid({
        orderNo: order.orderNo,
        tradeNo: res.txHash,
        channel: order.payChannel,
        amount: order.totalAmount,
        raw: res.raw,
      });
      await releaseCryptoAmountLock(order.productSnapshot as Record<string, unknown>);
      if (!outcome.alreadyProcessed) paidCount++;
    } catch (err) {
      console.error(`[Worker] Crypto markPaid error for ${order.orderNo}:`, err);
    }
  }

  return paidCount;
}

export async function runAllWorkerTasks(): Promise<void> {
  const lockKey = "ai_shop:worker:cron_lock";
  let acquired = false;
  try {
    const res = await redis.set(lockKey, "1", "EX", 55, "NX");
    acquired = res === "OK";
  } catch {
    acquired = true;
  }

  if (!acquired) return;

  try {
    const now = new Date();
    const [expired, unfrozen, expiredSeats, reminded, alerted, delivered, cryptoPaid] =
      await Promise.all([
        expirePendingOrders(now),
        unfreezeCommissions(now),
        expireSharedSeats(now),
        sendSeatExpiryReminders(now),
        alertExpiringSharedAccounts(now),
        processPendingDeliveries(),
        pollPendingCryptoOrders(now),
      ]);

    if (expired + unfrozen + expiredSeats + reminded + alerted + delivered + cryptoPaid > 0) {
      console.info(
        `[Worker] expiredOrders=${expired}, unfrozenCommissions=${unfrozen}, expiredSeats=${expiredSeats}, reminded=${reminded}, alerted=${alerted}, delivered=${delivered}, cryptoPaid=${cryptoPaid}`
      );
    }
  } finally {
    try {
      await redis.del(lockKey);
    } catch {
      // Ignore
    }
  }

  void syncPricesFromAiprice({ force: false, triggeredBy: "worker" }).catch((err) => {
    console.error("[Worker] Auto price sync error:", err);
  });

  void syncUpstreamStock({ force: false, triggeredBy: "worker" }).catch((err) => {
    console.error("[Worker] Auto stock monitor error:", err);
  });
}
