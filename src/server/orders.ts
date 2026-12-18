import crypto from "crypto";
import { Prisma, prisma, type Order } from "@/lib/prisma";
import { resolveSkuSource } from "@/lib/supplier-sources";
import { getSetting } from "@/server/settings";
import { calculateOrderPricing } from "@/server/pricing";
import { recalculateAgentVipLevel } from "@/server/agent-pricing";
import { createCommissionForCompletedOrder, resolveAffiliateAgent } from "@/server/affiliate";
import { hashPassword } from "@/server/auth";
import { createNewApiRedemption } from "@/server/newapi";
import { getSupplierAdapter } from "@/server/suppliers";
import { notifyAdmins, sendOrderDeliveryEmail } from "@/server/notify";
import { writeAdminLog } from "@/server/admin-log";
import {
  allocateUniqueCryptoAmount,
  getAvailableCryptoChannels,
  releaseCryptoAmountLock,
} from "@/server/payments/crypto";
import {
  allocateUniqueQrAmount,
  getAvailableQrChannels,
  releaseQrAmountLock,
} from "@/server/payments/qrpay";
import { fulfillViaSmartUpstream } from "@/server/upstream";

export type PayChannel = "alipay" | "wxpay" | "usdt_trc20" | "usdt_bep20" | "mock";

export class OrderError extends Error {
  code: string;
  status: number;
  constructor(message: string, code = "ORDER_ERROR", status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export interface ProductFormField {
  key: string;
  label: string;
  labelEn?: string;
  type: "text" | "email" | "textarea" | "password";
  required?: boolean;
}

export function generateOrderNo(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = [
    now.getFullYear(),
    pad(now.getMonth() + 1),
    pad(now.getDate()),
    pad(now.getHours()),
    pad(now.getMinutes()),
    pad(now.getSeconds()),
  ].join("");
  const rand = String(crypto.randomInt(100000, 1000000));
  return `${stamp}${rand}`;
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

export async function createOrder(params: {
  skuId: string;
  quantity: number;
  payChannel: PayChannel;
  couponCode?: string | null;
  formData?: Record<string, string> | null;
  userId?: string | null;
  userReferrerId?: string | null;
  guestEmail?: string | null;
  queryPassword?: string | null;
  affCookieCode?: string | null;
  renewSeatId?: string | null;
  ip?: string | null;
}): Promise<Order> {
  const sku = await prisma.sku.findUnique({
    where: { id: params.skuId },
    include: { product: true },
  });

  if (!sku || sku.status !== "ACTIVE" || sku.product.status !== "ACTIVE") {
    throw new OrderError("商品或规格不存在或已下架", "SKU_UNAVAILABLE", 400);
  }

  if (sku.product.requireLogin && !params.userId) {
    throw new OrderError("该商品需登录后购买", "LOGIN_REQUIRED", 401);
  }

  const normalizedGuestEmail = params.guestEmail?.trim().toLowerCase() || null;
  if (!params.userId) {
    if (!normalizedGuestEmail || !normalizedGuestEmail.includes("@")) {
      throw new OrderError("免登录下单请填写有效邮箱", "GUEST_EMAIL_REQUIRED", 400);
    }
    if (!params.queryPassword || params.queryPassword.trim().length < 4) {
      throw new OrderError("请设置至少 4 位的订单查询密码", "QUERY_PASSWORD_REQUIRED", 400);
    }
  }

  // Validate custom form fields for MANUAL
  const formFields = Array.isArray(sku.product.formFields)
    ? (sku.product.formFields as unknown as ProductFormField[])
    : [];
  const submittedForm = params.formData ?? {};
  for (const field of formFields) {
    const val = typeof submittedForm[field.key] === "string" ? submittedForm[field.key].trim() : "";
    if (field.required && !val) {
      throw new OrderError(`请填写 ${field.label}`, "FORM_FIELD_REQUIRED", 400);
    }
  }

  if (sku.product.deliveryType === "SHARED" && params.quantity !== 1) {
    throw new OrderError("共享账号每次只能购买 1 个座位", "SHARED_QTY_ONE", 400);
  }

  const pricing = await calculateOrderPricing({
    skuId: params.skuId,
    quantity: params.quantity,
    couponCode: params.couponCode,
    userId: params.userId,
    guestEmail: normalizedGuestEmail,
    affCookieCode: params.affCookieCode,
  });

  const legacyAgent =
    pricing.pricingMode === "RETAIL"
      ? await resolveAffiliateAgent({
          buyerUserId: params.userId,
          buyerReferrerId: params.userReferrerId,
          affCookieCode: params.affCookieCode,
        })
      : null;

  const resolvedAgentId =
    pricing.pricingMode === "AGENT_REFERRAL"
      ? pricing.directAgentId
      : pricing.pricingMode === "RETAIL"
        ? legacyAgent?.id ?? null
        : null;
  const resolvedSuperAgentId = pricing.superAgentId ?? null;

  const [affSettings, pricingSettings] = await Promise.all([
    getSetting("affiliate"),
    getSetting("pricing"),
  ]);
  if (pricingSettings.autoSyncSkuStock && sku.product.deliveryType === "MANUAL") {
    const skuSource = resolveSkuSource(sku.product.supplierConfig, sku.id);
    if (skuSource.stockStatus === "out_of_stock") {
      throw new OrderError("该规格当前暂时缺货，请切换其他有货规格或稍后再试", "OUT_OF_STOCK", 409);
    }
  }
  const now = new Date();
  const expiresAt = new Date(now.getTime() + affSettings.orderTimeoutMinutes * 60 * 1000);
  const queryPasswordHash = params.queryPassword?.trim()
    ? await hashPassword(params.queryPassword.trim())
    : null;

  let cryptoDetails: {
    cryptoNetwork: "usdt_trc20" | "usdt_bep20";
    cryptoAddress: string;
    cryptoAmount: string;
    cryptoRate: number;
  } | null = null;

  let qrDetails: {
    qrPayChannel: "alipay" | "wxpay";
    qrPayAmount: string;
    qrPayAmountCents: number;
    qrPayOffsetCents: number;
  } | null = null;

  if (params.payChannel === "usdt_trc20" || params.payChannel === "usdt_bep20") {
    const cryptoCfg = await getSetting("cryptoPay");
    const avail = getAvailableCryptoChannels(cryptoCfg);
    if (params.payChannel === "usdt_trc20" && !avail.usdtTrc20) {
      throw new OrderError("USDT-TRC20 收款通道未配置或未开启", "CRYPTO_UNAVAILABLE", 400);
    }
    if (params.payChannel === "usdt_bep20" && !avail.usdtBep20) {
      throw new OrderError("USDT-BEP20 收款通道未配置或未开启", "CRYPTO_UNAVAILABLE", 400);
    }
    const addr =
      params.payChannel === "usdt_trc20" ? cryptoCfg.trc20Address : cryptoCfg.bep20Address;
    cryptoDetails = await allocateUniqueCryptoAmount({
      network: params.payChannel,
      address: addr,
      totalCny: pricing.totalAmount,
      usdtRate: cryptoCfg.usdtRate,
      ttlSeconds: affSettings.orderTimeoutMinutes * 60,
    });
  } else if (params.payChannel === "alipay" || params.payChannel === "wxpay") {
    const qrCfg = await getSetting("qrPay");
    const qrAvail = getAvailableQrChannels(qrCfg);
    if (params.payChannel === "alipay" && !qrAvail.alipay) {
      throw new OrderError("支付宝经营码尚未上传或未开启", "QRPAY_UNAVAILABLE", 400);
    }
    if (params.payChannel === "wxpay" && !qrAvail.wxpay) {
      throw new OrderError("微信经营码尚未上传或未开启", "QRPAY_UNAVAILABLE", 400);
    }
    qrDetails = await allocateUniqueQrAmount({
      channel: params.payChannel,
      totalCny: pricing.totalAmount,
      offsetMode: qrCfg.offsetMode,
      maxOffsetCents: qrCfg.maxOffsetCents,
      ttlSeconds: affSettings.orderTimeoutMinutes * 60,
    });
  }

  const orderNo = generateOrderNo();

  let createdOrder: Order;
  try {
    createdOrder = await prisma.$transaction(async (tx) => {
    const order = await tx.order.create({
      data: {
        orderNo,
        userId: params.userId ?? null,
        guestEmail: normalizedGuestEmail,
        queryPasswordHash,
        skuId: sku.id,
        productSnapshot: {
          productId: sku.product.id,
          productSlug: sku.product.slug,
          productName: sku.product.name,
          productNameEn: sku.product.nameEn,
          brand: sku.product.brand,
          skuName: sku.name,
          skuNameEn: sku.nameEn,
          durationDays: sku.durationDays,
          newapiQuota: sku.newapiQuota,
          ...(cryptoDetails ?? {}),
          ...(qrDetails ?? {}),
        },
        deliveryType: sku.product.deliveryType,
        quantity: params.quantity,
        unitPrice: pricing.unitPrice,
        discountAmount: pricing.discountAmount,
        totalAmount: pricing.totalAmount,
        couponId: pricing.couponId,
        payChannel: params.payChannel,
        status: "PENDING",
        formData: Object.keys(submittedForm).length > 0 ? submittedForm : undefined,
        agentId: resolvedAgentId,
        superAgentId: resolvedSuperAgentId,
        orderPricingMode: pricing.pricingMode,
        pricingBreakdown: pricing.pricingBreakdown
          ? (pricing.pricingBreakdown as unknown as Prisma.InputJsonValue)
          : undefined,
        renewSeatId: params.renewSeatId ?? null,
        expiresAt,
        ip: params.ip ?? null,
      },
    });

    if (sku.product.deliveryType === "CARD") {
      const activeMaps = await tx.skuSupplierMap.findMany({
        where: { skuId: sku.id, status: "ACTIVE", store: { status: "ACTIVE" } },
        select: { id: true, preferLocalStock: true },
      });
      const hasUpstream = activeMaps.length > 0;
      const preferLocal = !hasUpstream || activeMaps.some((m) => m.preferLocalStock);

      if (preferLocal) {
        const rows = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM CardKey
          WHERE skuId = ${sku.id} AND status = 'AVAILABLE'
          LIMIT ${params.quantity}
          FOR UPDATE SKIP LOCKED
        `;

        if (rows.length >= params.quantity) {
          const ids = rows.map((r) => r.id);
          await tx.cardKey.updateMany({
            where: { id: { in: ids } },
            data: {
              status: "LOCKED",
              orderId: order.id,
              lockedUntil: expiresAt,
            },
          });
        } else if (!hasUpstream) {
          throw new OrderError("卡密库存不足", "OUT_OF_STOCK", 409);
        }
      }
    } else if (sku.product.deliveryType === "SHARED") {
      const durationDays = sku.durationDays ?? 30;
      if (params.renewSeatId) {
        const seat = await tx.sharedSeat.findUnique({
          where: { id: params.renewSeatId },
          include: { account: true },
        });
        if (!seat || !params.userId || seat.userId !== params.userId) {
          throw new OrderError("待续费座位不存在或无权操作", "RENEW_SEAT_INVALID", 400);
        }
        if (seat.status !== "ACTIVE" && seat.status !== "EXPIRED") {
          throw new OrderError("该座位当前状态不可续费", "RENEW_SEAT_INVALID", 400);
        }
        const baseEnd = seat.endAt && seat.endAt > now ? seat.endAt : now;
        const targetEnd = addDays(baseEnd, durationDays);
        if (seat.account.status !== "ACTIVE" || seat.account.expiresAt < targetEnd) {
          throw new OrderError("该共享账号剩余有效期不足，请购买新座位", "RENEW_BUY_NEW", 400);
        }
      } else {
        const minAccountExpiry = addDays(now, durationDays);
        const accounts = await tx.$queryRaw<Array<{ id: string; maxSeats: number }>>`
          SELECT sa.id, sa.maxSeats
          FROM SharedAccount sa
          WHERE sa.productId = ${sku.productId}
            AND sa.status = 'ACTIVE'
            AND sa.expiresAt >= ${minAccountExpiry}
          ORDER BY sa.expiresAt ASC
          FOR UPDATE
        `;
        let chosenAccountId: string | null = null;
        for (const acc of accounts) {
          const seatRows = await tx.$queryRaw<Array<{ id: string }>>`
            SELECT id FROM SharedSeat
            WHERE accountId = ${acc.id} AND status IN ('PENDING', 'ACTIVE')
            FOR UPDATE
          `;
          if (seatRows.length < acc.maxSeats) {
            chosenAccountId = acc.id;
            break;
          }
        }
        if (!chosenAccountId) {
          throw new OrderError("共享账号座位已满，请稍后再试", "NO_AVAILABLE_SEAT", 409);
        }

        await tx.sharedSeat.create({
          data: {
            accountId: chosenAccountId,
            orderId: order.id,
            userId: params.userId ?? null,
            status: "PENDING",
          },
        });
      }
    }

    return order;
    });
  } catch (err) {
    if (cryptoDetails) {
      await releaseCryptoAmountLock(cryptoDetails as unknown as Record<string, unknown>);
    }
    if (qrDetails) {
      await releaseQrAmountLock(qrDetails as unknown as Record<string, unknown>);
    }
    throw err;
  }

  return createdOrder;
}

export async function markPaid(params: {
  orderNo: string;
  tradeNo: string;
  channel: string;
  amount: string | number | Prisma.Decimal;
  raw?: unknown;
}): Promise<{ alreadyProcessed: boolean; order: Order }> {
  const paidAmount = new Prisma.Decimal(params.amount);

  const txResult = await prisma.$transaction(async (tx) => {
    const existingPayment = await tx.payment.findUnique({
      where: { tradeNo: params.tradeNo },
    });
    if (existingPayment) {
      const existingOrder = await tx.order.findUniqueOrThrow({
        where: { id: existingPayment.orderId },
      });
      return { alreadyProcessed: true, order: existingOrder, shouldFulfill: false };
    }

    const order = await tx.order.findUnique({
      where: { orderNo: params.orderNo },
      include: { sku: true },
    });
    if (!order) {
      throw new OrderError("订单不存在", "ORDER_NOT_FOUND", 404);
    }

    if (!paidAmount.eq(order.totalAmount)) {
      throw new OrderError(
        `支付金额不匹配: 实付 ${paidAmount.toFixed(2)} != 订单 ${order.totalAmount.toFixed(2)}`,
        "AMOUNT_MISMATCH",
        400
      );
    }

    const wasExpired = order.status === "EXPIRED";
    const updated = await tx.order.updateMany({
      where: {
        id: order.id,
        status: { in: ["PENDING", "EXPIRED"] },
      },
      data: {
        status: "PAID",
        paidAt: new Date(),
      },
    });

    if (updated.count === 0) {
      return { alreadyProcessed: true, order, shouldFulfill: false };
    }

    await tx.payment.create({
      data: {
        orderId: order.id,
        channel: params.channel,
        tradeNo: params.tradeNo,
        amount: paidAmount,
        status: "SUCCESS",
        raw: params.raw !== undefined ? (params.raw as object) : undefined,
      },
    });

    if (order.couponId) {
      await tx.coupon.update({
        where: { id: order.couponId },
        data: { usedCount: { increment: 1 } },
      });
    }

    let needsAttention = false;
    if (wasExpired) {
      if (order.deliveryType === "CARD") {
        const activeUpstreamCount = await tx.skuSupplierMap.count({
          where: { skuId: order.skuId, status: "ACTIVE", store: { status: "ACTIVE" } },
        });
        const rows = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM CardKey
          WHERE skuId = ${order.skuId} AND status = 'AVAILABLE'
          LIMIT ${order.quantity}
          FOR UPDATE SKIP LOCKED
        `;
        if (rows.length < order.quantity) {
          if (activeUpstreamCount === 0) {
            needsAttention = true;
          }
        } else {
          await tx.cardKey.updateMany({
            where: { id: { in: rows.map((r) => r.id) } },
            data: { status: "LOCKED", orderId: order.id },
          });
        }
      } else if (order.deliveryType === "SHARED" && !order.renewSeatId) {
        const durationDays = order.sku.durationDays ?? 30;
        const minExpiry = addDays(new Date(), durationDays);
        const accounts = await tx.$queryRaw<Array<{ id: string; maxSeats: number }>>`
          SELECT sa.id, sa.maxSeats
          FROM SharedAccount sa
          WHERE sa.productId = ${order.sku.productId}
            AND sa.status = 'ACTIVE'
            AND sa.expiresAt >= ${minExpiry}
          ORDER BY sa.expiresAt ASC
          FOR UPDATE
        `;
        let chosenAccountId: string | null = null;
        for (const acc of accounts) {
          const seatRows = await tx.$queryRaw<Array<{ id: string }>>`
            SELECT id FROM SharedSeat
            WHERE accountId = ${acc.id} AND status IN ('PENDING', 'ACTIVE')
            FOR UPDATE
          `;
          if (seatRows.length < acc.maxSeats) {
            chosenAccountId = acc.id;
            break;
          }
        }
        if (!chosenAccountId) {
          needsAttention = true;
        } else {
          await tx.sharedSeat.create({
            data: {
              accountId: chosenAccountId,
              orderId: order.id,
              userId: order.userId,
              status: "PENDING",
            },
          });
        }
      }
    }

    if (needsAttention) {
      const flagged = await tx.order.update({
        where: { id: order.id },
        data: { needsAttention: true },
      });
      return { alreadyProcessed: false, order: flagged, shouldFulfill: false };
    }

    const paidOrder = await tx.order.findUniqueOrThrow({ where: { id: order.id } });
    return { alreadyProcessed: false, order: paidOrder, shouldFulfill: true };
  });

  if (txResult.alreadyProcessed) {
    return { alreadyProcessed: true, order: txResult.order };
  }

  const snapshot = (txResult.order.productSnapshot as { productName?: string; skuName?: string }) ?? {};
  await notifyAdmins("新付款订单", [
    `订单号：${txResult.order.orderNo}`,
    `商品：${snapshot.productName ?? ""} - ${snapshot.skuName ?? ""}`,
    `金额：¥${txResult.order.totalAmount.toString()}`,
    `渠道：${params.channel}`,
  ]);

  if (txResult.order.needsAttention) {
    await notifyAdmins("订单需人工关注 (超时支付库存不足)", [
      `订单号：${txResult.order.orderNo}`,
      `请前往后台核查处理`,
    ]);
    return { alreadyProcessed: false, order: txResult.order };
  }

  if (txResult.shouldFulfill) {
    const fulfilled = await fulfillOrder(txResult.order.id);
    return { alreadyProcessed: false, order: fulfilled };
  }

  return { alreadyProcessed: false, order: txResult.order };
}

export async function fulfillOrder(orderId: string): Promise<Order> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      sku: { include: { product: true } },
    },
  });

  if (!order) {
    throw new OrderError("订单不存在", "ORDER_NOT_FOUND", 404);
  }
  if (order.status === "COMPLETED") {
    return order;
  }

  const now = new Date();
  const affSettings = await getSetting("affiliate");

  if (order.deliveryType === "CARD") {
    const completed = await prisma.$transaction(async (tx) => {
      const cards = await tx.cardKey.findMany({
        where: { orderId: order.id, status: "LOCKED" },
        orderBy: { createdAt: "asc" },
      });

      if (cards.length < order.quantity) {
        const hasUpstream =
          (await tx.skuSupplierMap.count({
            where: { skuId: order.skuId, status: "ACTIVE", store: { status: "ACTIVE" } },
          })) > 0;
        if (hasUpstream) {
          return null;
        }
        return tx.order.update({
          where: { id: order.id },
          data: { needsAttention: true },
        });
      }

      await tx.cardKey.updateMany({
        where: { id: { in: cards.map((c) => c.id) } },
        data: { status: "SOLD", soldAt: now },
      });

      const content = cards.map((c) => c.content).join("\n");
      const updated = await tx.order.update({
        where: { id: order.id },
        data: {
          status: "COMPLETED",
          deliveryContent: content,
          completedAt: now,
        },
      });

      await createCommissionForCompletedOrder(tx, updated.id, affSettings);
      return updated;
    });

    if (completed === null) {
      const upstreamRes = await fulfillViaSmartUpstream(order.id);
      return upstreamRes.order;
    }

    if (completed.status === "COMPLETED") {
      await checkLowStockAlert(order.skuId);
      await sendOrderDeliveryEmail(completed.id).catch(() => {});
    }
    return completed;
  }

  if (order.deliveryType === "SHARED") {
    const durationDays = order.sku.durationDays ?? 30;
    const completed = await prisma.$transaction(async (tx) => {
      if (order.renewSeatId) {
        const seat = await tx.sharedSeat.findUnique({ where: { id: order.renewSeatId } });
        if (!seat) {
          return tx.order.update({
            where: { id: order.id },
            data: { needsAttention: true },
          });
        }
        const base = seat.endAt && seat.endAt > now ? seat.endAt : now;
        const nextEnd = addDays(base, durationDays);
        await tx.sharedSeat.update({
          where: { id: seat.id },
          data: {
            status: "ACTIVE",
            endAt: nextEnd,
            remindedAt: null,
          },
        });
      } else {
        const seats = await tx.sharedSeat.findMany({
          where: { orderId: order.id, status: "PENDING" },
        });
        if (seats.length === 0) {
          return tx.order.update({
            where: { id: order.id },
            data: { needsAttention: true },
          });
        }
        const endAt = addDays(now, durationDays);
        await tx.sharedSeat.updateMany({
          where: { id: { in: seats.map((s) => s.id) } },
          data: {
            status: "ACTIVE",
            startAt: now,
            endAt,
          },
        });
      }

      const updated = await tx.order.update({
        where: { id: order.id },
        data: {
          status: "COMPLETED",
          completedAt: now,
        },
      });
      await createCommissionForCompletedOrder(tx, updated.id, affSettings);
      return updated;
    });

    if (completed.status === "COMPLETED") {
      await sendOrderDeliveryEmail(completed.id).catch(() => {});
    }
    return completed;
  }

  if (order.deliveryType === "NEWAPI") {
    const newapiConfig = await getSetting("newapi");
    const quota = order.sku.newapiQuota ?? 500000;
    try {
      const codes = await createNewApiRedemption({
        config: newapiConfig,
        name: order.orderNo,
        quota,
        count: order.quantity,
      });

      const completed = await prisma.$transaction(async (tx) => {
        const updated = await tx.order.update({
          where: { id: order.id },
          data: {
            status: "COMPLETED",
            deliveryContent: codes.join("\n"),
            completedAt: now,
          },
        });
        await createCommissionForCompletedOrder(tx, updated.id, affSettings);
        return updated;
      });

      await sendOrderDeliveryEmail(completed.id).catch(() => {});
      return completed;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "NEWAPI_FAILED";
      const processing = await prisma.order.update({
        where: { id: order.id },
        data: {
          status: "PROCESSING",
          supplierStatus: msg.slice(0, 190),
        },
      });
      return processing;
    }
  }

  // MANUAL
  const supplierKey = order.sku.product.supplierKey;
  const adapter = getSupplierAdapter(supplierKey);
  if (adapter && adapter.key !== "manual") {
    try {
      const snapshot = (order.productSnapshot as { productName?: string; skuName?: string }) ?? {};
      const cfg = (order.sku.product.supplierConfig as Record<string, unknown>) ?? {};
      const subRes = await adapter.submit(
        {
          orderNo: order.orderNo,
          productName: snapshot.productName ?? order.sku.product.name,
          skuName: snapshot.skuName ?? order.sku.name,
          quantity: order.quantity,
          formData: (order.formData as Record<string, unknown>) ?? null,
        },
        cfg
      );
      return prisma.order.update({
        where: { id: order.id },
        data: {
          status: "PROCESSING",
          supplierOrderId: subRes.supplierOrderId,
          supplierStatus: "processing",
        },
      });
    } catch (err) {
      return prisma.order.update({
        where: { id: order.id },
        data: {
          status: "PROCESSING",
          needsAttention: true,
          supplierStatus: err instanceof Error ? err.message.slice(0, 190) : "SUBMIT_FAILED",
        },
      });
    }
  }

  return prisma.order.update({
    where: { id: order.id },
    data: { status: "PROCESSING" },
  });
}

async function checkLowStockAlert(skuId: string): Promise<void> {
  const security = await getSetting("security");
  const count = await prisma.cardKey.count({
    where: { skuId, status: "AVAILABLE" },
  });
  if (count <= security.lowStockThreshold) {
    const sku = await prisma.sku.findUnique({
      where: { id: skuId },
      include: { product: { select: { name: true } } },
    });
    if (sku) {
      await notifyAdmins("卡密库存预警", [
        `商品：${sku.product.name} - ${sku.name}`,
        `当前可用库存：${count}`,
      ]);
    }
  }
}

export async function completeManualOrder(params: {
  orderId: string;
  staffUserId: string;
  receipt: string;
  ip?: string | null;
}): Promise<Order> {
  const now = new Date();
  const affSettings = await getSetting("affiliate");
  const updated = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: params.orderId } });
    if (!order) throw new OrderError("订单不存在", "ORDER_NOT_FOUND", 404);
    if (!["PAID", "PROCESSING", "FAILED"].includes(order.status)) {
      throw new OrderError("当前订单状态不可标记完成", "INVALID_STATUS", 400);
    }

    const res = await tx.order.updateMany({
      where: {
        id: order.id,
        status: { in: ["PAID", "PROCESSING", "FAILED"] },
      },
      data: {
        status: "COMPLETED",
        receipt: params.receipt.trim(),
        needsAttention: false,
        completedAt: now,
      },
    });
    if (res.count === 0) {
      throw new OrderError("当前订单状态不可标记完成", "INVALID_STATUS", 400);
    }
    const done = await tx.order.findUniqueOrThrow({ where: { id: order.id } });
    await createCommissionForCompletedOrder(tx, done.id, affSettings);
    return done;
  });

  await writeAdminLog({
    userId: params.staffUserId,
    action: "ORDER_COMPLETE_MANUAL",
    target: updated.orderNo,
    detail: { receipt: params.receipt },
    ip: params.ip,
  });

  await sendOrderDeliveryEmail(updated.id).catch(() => {});
  return updated;
}

export async function failOrder(params: {
  orderId: string;
  staffUserId: string;
  reason: string;
  ip?: string | null;
}): Promise<Order> {
  const updated = await prisma.order.update({
    where: { id: params.orderId },
    data: {
      status: "FAILED",
      adminNote: params.reason.trim(),
      needsAttention: true,
    },
  });

  await writeAdminLog({
    userId: params.staffUserId,
    action: "ORDER_MARK_FAILED",
    target: updated.orderNo,
    detail: { reason: params.reason },
    ip: params.ip,
  });

  return updated;
}

export async function refundOrder(params: {
  orderId: string;
  adminUserId: string;
  note?: string;
  ip?: string | null;
}): Promise<Order> {
  const agentSystem = await getSetting("agentSystem");
  const updated = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: params.orderId },
      include: { commissions: true },
    });
    if (!order) throw new OrderError("订单不存在", "ORDER_NOT_FOUND", 404);
    if (!["PAID", "PROCESSING", "COMPLETED", "FAILED"].includes(order.status)) {
      throw new OrderError("当前状态不可退款", "INVALID_STATUS", 400);
    }

    const res = await tx.order.updateMany({
      where: {
        id: order.id,
        status: { in: ["PAID", "PROCESSING", "COMPLETED", "FAILED"] },
      },
      data: {
        status: "REFUNDED",
        needsAttention: false,
        adminNote: params.note?.trim() || order.adminNote,
      },
    });
    if (res.count === 0) {
      throw new OrderError("当前状态不可退款", "INVALID_STATUS", 400);
    }
    const refunded = await tx.order.findUniqueOrThrow({ where: { id: order.id } });

    // Release shared seats (CARD keys do NOT return to stock)
    await tx.sharedSeat.updateMany({
      where: { orderId: order.id, status: { in: ["PENDING", "ACTIVE"] } },
      data: { status: "RELEASED" },
    });

    // Reverse all commissions on this order (both DIRECT and TEAM_SPREAD)
    for (const comm of order.commissions) {
      if (comm.status === "FROZEN") {
        await tx.commission.update({
          where: { id: comm.id },
          data: { status: "CANCELLED" },
        });
      } else if (comm.status === "AVAILABLE") {
        await tx.commission.update({
          where: { id: comm.id },
          data: { status: "CANCELLED" },
        });
        const agent = await tx.user.update({
          where: { id: comm.agentId },
          data: {
            commissionBalance: { decrement: comm.amount },
          },
          select: { commissionBalance: true },
        });
        await tx.commissionLog.create({
          data: {
            userId: comm.agentId,
            change: comm.amount.neg(),
            balanceAfter: agent.commissionBalance,
            type: "REFUND_CLAWBACK",
            refId: comm.id,
          },
        });
      }
    }

    // Recompute VIP levels for any involved agents (automatic downgrade if refunded below threshold)
    const affectedIds = new Set<string>();
    if (refunded.userId) affectedIds.add(refunded.userId);
    if (refunded.agentId) affectedIds.add(refunded.agentId);
    if (refunded.superAgentId) affectedIds.add(refunded.superAgentId);
    for (const uid of affectedIds) {
      await recalculateAgentVipLevel(tx, uid, agentSystem.vipTiers);
    }

    return refunded;
  });

  await writeAdminLog({
    userId: params.adminUserId,
    action: "ORDER_REFUND",
    target: updated.orderNo,
    detail: { note: params.note },
    ip: params.ip,
  });

  return updated;
}
