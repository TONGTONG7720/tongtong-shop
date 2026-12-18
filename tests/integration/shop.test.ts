import "dotenv/config";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { execSync } from "child_process";

// Point DATABASE_URL to TEST_DATABASE_URL before importing prisma/server modules
if (process.env.TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
}
process.env.DISABLE_RATE_LIMIT = "1";

import { prisma, Prisma } from "@/lib/prisma";
import { clearSettingsCache } from "@/server/settings";
import { calculateOrderPricing, PricingError } from "@/server/pricing";
import { createOrder, markPaid, refundOrder } from "@/server/orders";
import { expirePendingOrders, unfreezeCommissions } from "@/worker/tasks";
import { requestWithdrawal } from "@/server/withdrawals";
import { probeSkuQuotes } from "@/server/upstream";

describe("Integration tests against ai_shop_test", () => {
  let categoryId = "";
  let cardProductId = "";
  let cardSkuId = "";
  let sharedProductId = "";
  let sharedSkuId = "";
  let agentId = "";
  let buyerId = "";

  beforeAll(async () => {
    const testUrl = process.env.TEST_DATABASE_URL ?? "mysql://root:root@127.0.0.1:3306/ai_shop_test";
    if (!testUrl.endsWith("/ai_shop_test")) {
      throw new Error(`Refusing to run integration tests on non-test DB: ${testUrl}`);
    }
    process.env.DATABASE_URL = testUrl;

    execSync("npx.cmd prisma migrate deploy", {
      env: { ...process.env, DATABASE_URL: testUrl },
      stdio: "pipe",
    });

    // Clean all tables in ai_shop_test before running tests
    await prisma.$transaction([
      prisma.upstreamOrderLog.deleteMany(),
      prisma.skuSupplierMap.deleteMany(),
      prisma.upstreamStore.deleteMany(),
      prisma.adminLog.deleteMany(),
      prisma.ticketMessage.deleteMany(),
      prisma.ticket.deleteMany(),
      prisma.commissionLog.deleteMany(),
      prisma.commission.deleteMany(),
      prisma.withdrawal.deleteMany(),
      prisma.payment.deleteMany(),
      prisma.sharedSeat.deleteMany(),
      prisma.cardKey.deleteMany(),
      prisma.order.deleteMany(),
      prisma.sharedAccount.deleteMany(),
      prisma.sku.deleteMany(),
      prisma.product.deleteMany(),
      prisma.category.deleteMany(),
      prisma.coupon.deleteMany(),
      prisma.announcement.deleteMany(),
      prisma.article.deleteMany(),
      prisma.setting.deleteMany(),
      prisma.emailCode.deleteMany(),
      prisma.session.deleteMany(),
      prisma.user.deleteMany(),
    ]);

    await clearSettingsCache();

    const agent = await prisma.user.create({
      data: {
        email: "agent@test.local",
        passwordHash: "hash",
        affCode: "AGENT01",
        role: "USER",
        emailVerified: true,
      },
    });
    agentId = agent.id;

    const buyer = await prisma.user.create({
      data: {
        email: "buyer@test.local",
        passwordHash: "hash",
        affCode: "BUYER01",
        referrerId: agent.id,
        role: "USER",
        emailVerified: true,
      },
    });
    buyerId = buyer.id;

    const cat = await prisma.category.create({
      data: { name: "TestCat", nameEn: "TestCat" },
    });
    categoryId = cat.id;

    const cardProd = await prisma.product.create({
      data: {
        categoryId,
        slug: "test-card-prod",
        name: "Test Card",
        nameEn: "Test Card",
        deliveryType: "CARD",
        description: "d",
        descriptionEn: "d",
      },
    });
    cardProductId = cardProd.id;

    const cardSku = await prisma.sku.create({
      data: {
        productId: cardProductId,
        name: "1M",
        nameEn: "1M",
        price: "100.00",
        minQty: 1,
        maxQty: 10,
      },
    });
    cardSkuId = cardSku.id;

    const sharedProd = await prisma.product.create({
      data: {
        categoryId,
        slug: "test-shared-prod",
        name: "Test Shared",
        nameEn: "Test Shared",
        deliveryType: "SHARED",
        description: "d",
        descriptionEn: "d",
      },
    });
    sharedProductId = sharedProd.id;

    const sharedSku = await prisma.sku.create({
      data: {
        productId: sharedProductId,
        name: "30D",
        nameEn: "30D",
        price: "50.00",
        durationDays: 30,
        minQty: 1,
        maxQty: 1,
      },
    });
    sharedSkuId = sharedSku.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("handles pricing & coupon boundary conditions", async () => {
    await prisma.coupon.create({
      data: {
        code: "PCT10",
        type: "PERCENT",
        value: "10.00",
        minAmount: "50.00",
        maxUses: 5,
        perUserLimit: 2,
      },
    });
    await prisma.coupon.create({
      data: {
        code: "BIGFIX",
        type: "FIXED",
        value: "999.00",
        minAmount: "10.00",
      },
    });
    await prisma.coupon.create({
      data: {
        code: "EXPIRED1",
        type: "FIXED",
        value: "10.00",
        endsAt: new Date(Date.now() - 10000),
      },
    });

    const p1 = await calculateOrderPricing({ skuId: cardSkuId, quantity: 1, couponCode: "PCT10" });
    expect(p1.discountAmount.toFixed(2)).toBe("10.00");
    expect(p1.totalAmount.toFixed(2)).toBe("90.00");

    // Minimum floor 0.01
    const p2 = await calculateOrderPricing({ skuId: cardSkuId, quantity: 1, couponCode: "BIGFIX" });
    expect(p2.totalAmount.toFixed(2)).toBe("0.01");

    // Expired coupon throws
    await expect(
      calculateOrderPricing({ skuId: cardSkuId, quantity: 1, couponCode: "EXPIRED1" })
    ).rejects.toThrow(PricingError);
  });

  it("prevents overselling under 20 concurrent card orders for 5 cards", async () => {
    await prisma.cardKey.createMany({
      data: Array.from({ length: 5 }, (_, i) => ({
        skuId: cardSkuId,
        content: `CONC-CARD-${i + 1}`,
        status: "AVAILABLE" as const,
      })),
    });

    const results = await Promise.allSettled(
      Array.from({ length: 20 }, () =>
        createOrder({
          skuId: cardSkuId,
          quantity: 1,
          payChannel: "mock",
          userId: buyerId,
          userReferrerId: agentId,
        })
      )
    );

    const succeeded = results.filter((r) => r.status === "fulfilled");
    const failed = results.filter((r) => r.status === "rejected");
    expect(succeeded).toHaveLength(5);
    expect(failed).toHaveLength(15);

    const lockedCards = await prisma.cardKey.findMany({
      where: { skuId: cardSkuId, status: "LOCKED" },
    });
    expect(lockedCards).toHaveLength(5);

    // Expire them with worker and verify cards return to AVAILABLE
    const future = new Date(Date.now() + 60 * 60 * 1000);
    const expiredCount = await expirePendingOrders(future);
    expect(expiredCount).toBe(5);

    const availableCards = await prisma.cardKey.findMany({
      where: { skuId: cardSkuId, status: "AVAILABLE" },
    });
    expect(availableCards).toHaveLength(5);
  });

  it("enforces markPaid idempotency, rejects mismatched amount, unfreezes commission, prevents concurrent negative withdrawal, and claws back on refund", async () => {
    const order = await createOrder({
      skuId: cardSkuId,
      quantity: 2,
      payChannel: "mock",
      userId: buyerId,
      userReferrerId: agentId,
    });

    // Amount mismatch rejected
    await expect(
      markPaid({
        orderNo: order.orderNo,
        tradeNo: "TRADE-BAD",
        channel: "mock",
        amount: "1.00",
      })
    ).rejects.toThrow("支付金额不匹配");

    // First markPaid succeeds
    const r1 = await markPaid({
      orderNo: order.orderNo,
      tradeNo: "TRADE-IDEMP-1",
      channel: "mock",
      amount: order.totalAmount,
    });
    expect(r1.alreadyProcessed).toBe(false);
    expect(r1.order.status).toBe("COMPLETED");

    // Duplicate callback is idempotent
    const r2 = await markPaid({
      orderNo: order.orderNo,
      tradeNo: "TRADE-IDEMP-1",
      channel: "mock",
      amount: order.totalAmount,
    });
    expect(r2.alreadyProcessed).toBe(true);

    const payments = await prisma.payment.count({ where: { orderId: order.id } });
    const commissions = await prisma.commission.findMany({ where: { orderId: order.id } });
    expect(payments).toBe(1);
    expect(commissions).toHaveLength(1);
    expect(commissions[0].status).toBe("FROZEN");
    expect(commissions[0].amount.toFixed(2)).toBe("20.00"); // 200 * 0.10

    // Add another commission so agent balance reaches 60.00 (>= 50 minWithdrawAmount)
    await prisma.user.update({
      where: { id: agentId },
      data: { commissionBalance: "40.00" },
    });

    // Unfreeze commission via worker with future date
    const unfrozen = await unfreezeCommissions(new Date(Date.now() + 10 * 24 * 60 * 60 * 1000));
    expect(unfrozen).toBe(1);

    const agentAfterUnfreeze = await prisma.user.findUniqueOrThrow({ where: { id: agentId } });
    expect(agentAfterUnfreeze.commissionBalance.toFixed(2)).toBe("60.00");

    // 5 concurrent withdrawal requests of 50.00 -> only 1 succeeds, balance never negative
    const wResults = await Promise.allSettled(
      Array.from({ length: 5 }, () =>
        requestWithdrawal({
          userId: agentId,
          amount: "50.00",
          alipayAccount: "agent@alipay.com",
          realName: "张三",
        })
      )
    );
    const wSuccess = wResults.filter((x) => x.status === "fulfilled");
    expect(wSuccess).toHaveLength(1);

    const agentAfterWithdraw = await prisma.user.findUniqueOrThrow({ where: { id: agentId } });
    expect(agentAfterWithdraw.commissionBalance.toFixed(2)).toBe("10.00");

    // Refund order -> claws back 20.00 commission (10.00 - 20.00 = -10.00 allowed)
    const admin = await prisma.user.create({
      data: { email: "admin@test.local", passwordHash: "h", role: "ADMIN", affCode: "ADM01" },
    });
    await refundOrder({ orderId: order.id, adminUserId: admin.id, note: "test refund" });

    const commAfterRefund = await prisma.commission.findFirstOrThrow({
      where: { orderId: order.id, agentId },
    });
    expect(commAfterRefund.status).toBe("CANCELLED");

    const agentAfterClawback = await prisma.user.findUniqueOrThrow({ where: { id: agentId } });
    expect(agentAfterClawback.commissionBalance.toFixed(2)).toBe("-10.00");
  });

  it("allocates shared seats safely and handles renewal checks", async () => {
    const acc = await prisma.sharedAccount.create({
      data: {
        productId: sharedProductId,
        username: "shared-1@test.local",
        password: "p1",
        maxSeats: 2,
        expiresAt: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000), // 45 days left
      },
    });

    // 5 concurrent buyers for 2 seats -> only 2 succeed
    const seatOrders = await Promise.allSettled(
      Array.from({ length: 5 }, () =>
        createOrder({
          skuId: sharedSkuId,
          quantity: 1,
          payChannel: "mock",
          userId: buyerId,
        })
      )
    );
    const okOrders = seatOrders
      .filter((r): r is PromiseFulfilledResult<Awaited<ReturnType<typeof createOrder>>> => r.status === "fulfilled")
      .map((r) => r.value);
    expect(okOrders).toHaveLength(2);

    // Mark first order paid -> seat becomes ACTIVE (endAt = now + 30d)
    await markPaid({
      orderNo: okOrders[0].orderNo,
      tradeNo: "SH-1",
      channel: "mock",
      amount: okOrders[0].totalAmount,
    });

    const seat = await prisma.sharedSeat.findFirstOrThrow({
      where: { orderId: okOrders[0].id },
    });
    expect(seat.status).toBe("ACTIVE");

    // Renewal for +30d would require account.expiresAt >= 60d, but account only has 45d -> rejects
    await expect(
      createOrder({
        skuId: sharedSkuId,
        quantity: 1,
        payChannel: "mock",
        userId: buyerId,
        renewSeatId: seat.id,
      })
    ).rejects.toThrow("请购买新座位");

    // Extend account expiry to 120d -> renewal succeeds and extends seat.endAt
    await prisma.sharedAccount.update({
      where: { id: acc.id },
      data: { expiresAt: new Date(Date.now() + 120 * 24 * 60 * 60 * 1000) },
    });

    const renewOrder = await createOrder({
      skuId: sharedSkuId,
      quantity: 1,
      payChannel: "mock",
      userId: buyerId,
      renewSeatId: seat.id,
    });
    await markPaid({
      orderNo: renewOrder.orderNo,
      tradeNo: "SH-RENEW-1",
      channel: "mock",
      amount: renewOrder.totalAmount,
    });

    const renewedSeat = await prisma.sharedSeat.findUniqueOrThrow({ where: { id: seat.id } });
    expect(new Prisma.Decimal(renewedSeat.endAt!.getTime()).gt(seat.endAt!.getTime())).toBe(true);
  });

  it("picks lowest-price eligible upstream store, skips over-budget stores, fails over on error, and logs exact profit", async () => {
    const upstreamProd = await prisma.product.create({
      data: {
        categoryId,
        slug: "test-smart-upstream-card",
        name: "多店比价卡密商品",
        nameEn: "Smart Upstream Card",
        deliveryType: "CARD",
        description: "desc",
        descriptionEn: "desc",
      },
    });
    const upstreamSku = await prisma.sku.create({
      data: {
        productId: upstreamProd.id,
        name: "月卡规格",
        nameEn: "1 Month",
        price: new Prisma.Decimal("138.00"),
      },
    });

    // Store B is cheapest (¥95) but fails on purchase -> must failover to Store C (¥102)
    // Store A is ¥120 (eligible fallback), Store D is ¥135 > maxUnitCost ¥128 (circuit-broken!)
    const [storeA, storeB, storeC, storeD] = await Promise.all([
      prisma.upstreamStore.create({
        data: {
          name: "A店-120元",
          adapterType: "sandbox",
          baseUrl: "https://sandbox-a.local",
          merchantId: "SBX-A",
          apiKey: "k-a",
          cachedBalance: new Prisma.Decimal("500.00"),
          extraConfig: { mockBalance: 500, mockQuotes: { PA: { price: 120, stock: 10 } } },
        },
      }),
      prisma.upstreamStore.create({
        data: {
          name: "B店-95元故障",
          adapterType: "sandbox",
          baseUrl: "https://sandbox-b.local",
          merchantId: "SBX-B",
          apiKey: "k-b",
          cachedBalance: new Prisma.Decimal("500.00"),
          extraConfig: {
            mockBalance: 500,
            mockQuotes: { PB: { price: 95, stock: 10, failOnBuy: true } },
          },
        },
      }),
      prisma.upstreamStore.create({
        data: {
          name: "C店-102元次低胜出",
          adapterType: "sandbox",
          baseUrl: "https://sandbox-c.local",
          merchantId: "SBX-C",
          apiKey: "k-c",
          cachedBalance: new Prisma.Decimal("500.00"),
          extraConfig: {
            mockBalance: 500,
            mockQuotes: { PC: { price: 102, stock: 10, cardPrefix: "WINC" } },
          },
        },
      }),
      prisma.upstreamStore.create({
        data: {
          name: "D店-135元超红线",
          adapterType: "sandbox",
          baseUrl: "https://sandbox-d.local",
          merchantId: "SBX-D",
          apiKey: "k-d",
          cachedBalance: new Prisma.Decimal("500.00"),
          extraConfig: { mockBalance: 500, mockQuotes: { PD: { price: 135, stock: 10 } } },
        },
      }),
    ]);

    await prisma.skuSupplierMap.createMany({
      data: [
        {
          skuId: upstreamSku.id,
          storeId: storeA.id,
          remoteProductId: "PA",
          maxUnitCost: new Prisma.Decimal("128.00"),
          preferLocalStock: false,
        },
        {
          skuId: upstreamSku.id,
          storeId: storeB.id,
          remoteProductId: "PB",
          maxUnitCost: new Prisma.Decimal("128.00"),
          preferLocalStock: false,
        },
        {
          skuId: upstreamSku.id,
          storeId: storeC.id,
          remoteProductId: "PC",
          maxUnitCost: new Prisma.Decimal("128.00"),
          preferLocalStock: false,
        },
        {
          skuId: upstreamSku.id,
          storeId: storeD.id,
          remoteProductId: "PD",
          maxUnitCost: new Prisma.Decimal("128.00"),
          preferLocalStock: false,
        },
      ],
    });

    // Probe checks: Store B ranks #1 eligible, Store D is marked ineligible due to cost circuit-breaker
    const probe = await probeSkuQuotes(upstreamSku.id);
    expect(probe[0]).toMatchObject({ storeId: storeB.id, isWinner: true, unitPrice: 95 });
    const dRow = probe.find((r) => r.storeId === storeD.id);
    expect(dRow?.eligible).toBe(false);
    expect(dRow?.skipReason).toContain("熔断");

    // Checkout order with 0 local cards -> fulfills via C店 (¥102) after B店 fails over!
    const order = await createOrder({
      skuId: upstreamSku.id,
      quantity: 1,
      payChannel: "mock",
      userId: buyerId,
    });
    const res = await markPaid({
      orderNo: order.orderNo,
      tradeNo: "UPSTREAM-PAY-1",
      channel: "mock",
      amount: order.totalAmount,
    });

    expect(res.order.status).toBe("COMPLETED");
    expect(res.order.deliveryContent).toContain("WINC-");

    const logs = await prisma.upstreamOrderLog.findMany({
      where: { orderId: order.id },
      orderBy: { createdAt: "asc" },
    });
    expect(logs.some((l) => l.storeId === storeB.id && l.status === "FAILED")).toBe(true);
    const winLog = logs.find((l) => l.storeId === storeC.id && l.status === "SUCCESS");
    expect(winLog).toBeTruthy();
    expect(winLog!.totalCost.toFixed(2)).toBe("102.00");
    expect(winLog!.profit.toFixed(2)).toBe("36.00"); // 138.00 - 102.00 = 36.00

    const storeCAfter = await prisma.upstreamStore.findUniqueOrThrow({ where: { id: storeC.id } });
    expect(storeCAfter.cachedBalance?.toFixed(2)).toBe("398.00");
  });
});
