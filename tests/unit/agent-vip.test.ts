import { describe, expect, it } from "vitest";
import {
  computeTierPrices,
  DEFAULT_AGENT_CUSTOM_CONFIG,
  DEFAULT_AGENT_SYSTEM_SETTINGS,
  normalizeVipTiers,
  parseAgentConfig,
  resolveVipProgress,
} from "@/lib/vip-tiers";
import { assertHasRole, canRoleAccess } from "@/server/auth";

describe("VIP 1-10 ladder progression & config normalization", () => {
  it("normalizes tiers monotonically with level 1 fixed at 0 threshold", () => {
    const normalized = normalizeVipTiers([
      { level: 1, name: "起始", minVolume: 999, floorDiscountPercent: 50, commissionBonusPercent: 1, freezeDays: 5 },
      { level: 2, name: "进阶", minVolume: 500, floorDiscountPercent: 0.5, commissionBonusPercent: 0.5, freezeDays: 6 },
      { level: 3, name: "异常下降", minVolume: 200, floorDiscountPercent: 1, commissionBonusPercent: 1, freezeDays: 6 },
    ]);
    expect(normalized).toHaveLength(10);
    expect(normalized[0].minVolume).toBe(0);
    expect(normalized[0].floorDiscountPercent).toBe(20); // clamped to max 20
    expect(normalized[1].minVolume).toBe(500);
    expect(normalized[2].minVolume).toBeGreaterThanOrEqual(normalized[1].minVolume);
  });

  it("computes progressive VIP levels across 1..10 milestones", () => {
    expect(resolveVipProgress(0).current.level).toBe(1);
    expect(resolveVipProgress(999.99).current.level).toBe(1);
    expect(resolveVipProgress(1000).current.level).toBe(2);
    expect(resolveVipProgress(20000).current.level).toBe(5);
    expect(resolveVipProgress(500000).current.level).toBe(10);
    expect(resolveVipProgress(650000).next).toBeNull();
    expect(resolveVipProgress(650000).progressPercent).toBe(100);
  });
});

describe("Multi-tier agent pricing floor invariants", () => {
  it("enforces upstreamCost <= effectiveSuperFloor <= subAgentPrice <= superRetailPrice <= subRetailPrice", () => {
    const prices = computeTierPrices({
      baseRetailPrice: 150,
      upstreamCost: 100,
      system: DEFAULT_AGENT_SYSTEM_SETTINGS,
      superVipLevel: 1,
      superConfig: {
        ...DEFAULT_AGENT_CUSTOM_CONFIG,
        subMarkupMode: "percent",
        subMarkupValue: 5,
        retailMarkupMode: "fixed",
        retailMarkupValue: 20,
      },
      subVipLevel: 1,
      subConfig: {
        ...DEFAULT_AGENT_CUSTOM_CONFIG,
        retailMarkupMode: "fixed",
        retailMarkupValue: 5,
      },
    });

    expect(prices.upstreamCostFloor).toBe(100);
    expect(prices.platformSuperFloor).toBe(102); // 100 * 1.02
    expect(prices.effectiveSuperFloor).toBe(102);
    expect(prices.subAgentPrice).toBeGreaterThanOrEqual(prices.effectiveSuperFloor);
    expect(prices.superRetailPrice).toBeGreaterThanOrEqual(prices.subAgentPrice);
    expect(prices.subRetailPrice).toBeGreaterThanOrEqual(prices.subAgentPrice);
  });

  it("never drops below upstreamCost even with VIP10 + max custom floor discount", () => {
    const prices = computeTierPrices({
      baseRetailPrice: 120,
      upstreamCost: 100,
      system: DEFAULT_AGENT_SYSTEM_SETTINGS,
      platformFloorOverride: 101,
      superVipLevel: 10,
      superConfig: {
        ...DEFAULT_AGENT_CUSTOM_CONFIG,
        customFloorDiscountPercent: 20,
      },
    });
    expect(prices.effectiveSuperFloor).toBeGreaterThanOrEqual(100);
  });

  it("clamps invalid agent manual overrides upward to safe floor", () => {
    const prices = computeTierPrices({
      baseRetailPrice: 140,
      upstreamCost: 100,
      system: DEFAULT_AGENT_SYSTEM_SETTINGS,
      superOverrideSubPrice: 50,
      superOverrideRetailPrice: 60,
      subOverrideRetailPrice: 70,
    });
    expect(prices.subAgentPrice).toBeGreaterThanOrEqual(prices.effectiveSuperFloor);
    expect(prices.superRetailPrice).toBeGreaterThanOrEqual(prices.subAgentPrice);
    expect(prices.subRetailPrice).toBeGreaterThanOrEqual(prices.subAgentPrice);
  });

  it("applies standalone markup above platformSuperFloor for parentless AGENT", () => {
    const prices = computeTierPrices({
      baseRetailPrice: 150,
      upstreamCost: 100,
      system: DEFAULT_AGENT_SYSTEM_SETTINGS,
      hasSuperParent: false,
      subVipLevel: 1,
    });
    expect(prices.platformSuperFloor).toBe(102);
    expect(prices.subAgentPrice).toBeGreaterThanOrEqual(prices.platformSuperFloor);
  });
});

describe("Agent brand parsing & role access isolation", () => {
  it("allows safe QR asset URLs and disables brand if shopName empty", () => {
    const disabledCfg = parseAgentConfig({
      brand: { enabled: true, shopName: "   ", qrCodeUrl: "/api/assets/qr/agent_123" },
    });
    expect(disabledCfg.brand.enabled).toBe(false);
    expect(disabledCfg.brand.qrCodeUrl).toBe("/api/assets/qr/agent_123");

    const unsafeQr = parseAgentConfig({
      brand: { enabled: true, shopName: "MyShop", qrCodeUrl: "javascript:alert(1)" },
    });
    expect(unsafeQr.brand.enabled).toBe(true);
    expect(unsafeQr.brand.qrCodeUrl).toBe("");
  });

  it("blocks AGENT and SUPER_AGENT from STAFF/ADMIN privileges", () => {
    expect(canRoleAccess("AGENT", "STAFF")).toBe(false);
    expect(canRoleAccess("SUPER_AGENT", "STAFF")).toBe(false);
    expect(canRoleAccess("SUPER_AGENT", "ADMIN")).toBe(false);
    expect(() => assertHasRole({ role: "SUPER_AGENT", status: "ACTIVE" }, "STAFF")).toThrow();
    expect(() => assertHasRole({ role: "AGENT", status: "ACTIVE" }, "ADMIN")).toThrow();
  });
});
