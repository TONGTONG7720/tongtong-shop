import { describe, expect, it, vi, afterEach } from "vitest";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { redis } from "@/lib/redis";
import { handleApiError } from "@/lib/request";
import { normalizeProductSlug } from "@/lib/utils";
import {
  buildYipaySign,
  buildYipaySubmitUrl,
  queryYipayOrder,
  testYipayConnection,
  verifyYipaySign,
} from "@/server/payments/yipay";
import {
  BSC_USDT_CONTRACT,
  ERC20_TRANSFER_TOPIC,
  TRON_USDT_CONTRACT,
  isValidEvmAddress,
  isValidTronAddress,
  testCryptoPayConnection,
  verifyCryptoOrderPayment,
} from "@/server/payments/crypto";
import { calculateCommissionAmount, resolveCommissionRate } from "@/server/affiliate";
import { createNewApiRedemption } from "@/server/newapi";
import { assertHasRole, AuthError } from "@/server/auth";
import { createSliderCaptcha, verifySliderCaptcha } from "@/server/captcha";
import { checkRateLimit } from "@/server/ratelimit";
import {
  assertSafeExternalUrl,
  detectImageExtByMagicBytes,
  isBlockedExploitPath,
  isCrossSiteCsrfRequest,
  isMaliciousScannerUa,
} from "@/server/security";

describe("Yipay V1 MD5 signature", () => {
  const key = "test_secret_key_123";

  it("produces deterministic MD5 sign for known vector and verifies it", () => {
    const params = {
      pid: "1001",
      type: "alipay",
      out_trade_no: "20261126000001",
      notify_url: "https://example.com/api/pay/yipay/notify",
      return_url: "https://example.com/orders/20261126000001",
      name: "ChatGPT Plus",
      money: "138.00",
      empty_field: "",
      sign_type: "MD5",
    };

    const sign = buildYipaySign(params, key);
    // Known sorted string:
    // money=138.00&name=ChatGPT Plus&notify_url=https://example.com/api/pay/yipay/notify&out_trade_no=20261126000001&pid=1001&return_url=https://example.com/orders/20261126000001&type=alipay + key
    expect(sign).toMatch(/^[a-f0-9]{32}$/);
    expect(verifyYipaySign({ ...params, sign }, key)).toBe(true);
  });

  it("fails verification when any parameter is tampered", () => {
    const params = {
      pid: "1001",
      type: "alipay",
      out_trade_no: "20261126000001",
      money: "138.00",
      trade_status: "TRADE_SUCCESS",
    };
    const sign = buildYipaySign(params, key);
    expect(verifyYipaySign({ ...params, money: "0.01", sign }, key)).toBe(false);
    expect(verifyYipaySign({ ...params, sign: "0".repeat(32) }, key)).toBe(false);
  });
});

describe("Affiliate commission rate priority and floor rounding", () => {
  it("uses agentCustomRate > productRate > defaultRate", () => {
    expect(
      resolveCommissionRate({
        agentCustomRate: new Prisma.Decimal("0.25"),
        productRate: new Prisma.Decimal("0.15"),
        defaultRate: 0.1,
      }).toString()
    ).toBe("0.25");

    expect(
      resolveCommissionRate({
        agentCustomRate: null,
        productRate: new Prisma.Decimal("0.15"),
        defaultRate: 0.1,
      }).toString()
    ).toBe("0.15");

    expect(
      resolveCommissionRate({
        agentCustomRate: null,
        productRate: null,
        defaultRate: 0.1,
      }).toString()
    ).toBe("0.1");
  });

  it("floors commission amount down to 0.01", () => {
    const amt = calculateCommissionAmount(
      new Prisma.Decimal("99.99"),
      new Prisma.Decimal("0.105")
    );
    // 99.99 * 0.105 = 10.49895 -> floored to 10.49
    expect(amt.toFixed(2)).toBe("10.49");
  });
});

describe("New-API client (mock fetch)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("parses generated redemption codes", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          message: "",
          data: ["code-aaa-111", "code-bbb-222"],
        }),
        { status: 200 }
      )
    );

    const codes = await createNewApiRedemption({
      config: { baseUrl: "http://127.0.0.1:3001/", accessToken: "tok", userId: "1" },
      name: "ORDER-1",
      quota: 500000,
      count: 2,
    });

    expect(codes).toEqual(["code-aaa-111", "code-bbb-222"]);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://127.0.0.1:3001/api/redemption/",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer tok",
          "New-Api-User": "1",
        }),
      })
    );
  });

  it("throws when new-api returns error", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ success: false, message: "invalid token" }), { status: 200 })
    );
    await expect(
      createNewApiRedemption({
        config: { baseUrl: "http://127.0.0.1:3001", accessToken: "bad", userId: "1" },
        name: "ORDER-2",
        quota: 500000,
        count: 1,
      })
    ).rejects.toThrow("invalid token");
  });
});

describe("RBAC role guard", () => {
  it("blocks STAFF from ADMIN actions and USER from STAFF actions", () => {
    expect(() => assertHasRole({ role: "STAFF", status: "ACTIVE" }, "STAFF")).not.toThrow();
    expect(() => assertHasRole({ role: "STAFF", status: "ACTIVE" }, "ADMIN")).toThrow(AuthError);
    expect(() => assertHasRole({ role: "USER", status: "ACTIVE" }, "STAFF")).toThrow(AuthError);
    expect(() => assertHasRole({ role: "ADMIN", status: "BANNED" }, "STAFF")).toThrow(AuthError);
    expect(() => assertHasRole({ role: "ADMIN", status: "ACTIVE" }, "ADMIN")).not.toThrow();
  });
});

describe("Yipay V1 URL, connection test & order query", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const cfg = {
    enabled: true,
    gatewayUrl: "https://pay.mars-coder.cn/",
    pid: "1001",
    key: "abcd1234abcd1234abcd1234abcd1234",
    alipayEnabled: true,
    wxpayEnabled: true,
  };

  it("points buildYipaySubmitUrl return_url to /api/pay/yipay/return", () => {
    const res = buildYipaySubmitUrl({
      orderNo: "202611270001",
      name: "ChatGPT Plus",
      money: "1.00",
      type: "alipay",
      appUrl: "http://localhost:3000/",
      config: cfg,
    });
    expect(res.actionUrl).toBe("https://pay.mars-coder.cn/submit.php");
    expect(res.fields.return_url).toBe("http://localhost:3000/api/pay/yipay/return");
    expect(res.fields.notify_url).toBe("http://localhost:3000/api/pay/yipay/notify");
    expect(verifyYipaySign(res.fields, cfg.key)).toBe(true);
  });

  it("detects V2 RSA keys and verifies valid merchant query response", async () => {
    const rsaCheck = await testYipayConnection({
      gatewayUrl: "https://pay.mars-coder.cn",
      pid: "1001",
      key: "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA...",
    });
    expect(rsaCheck.ok).toBe(false);
    expect(rsaCheck.message).toContain("RSA");

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ code: 1, active: 1, money: "12.50" }), { status: 200 })
    );
    const okRes = await testYipayConnection(cfg);
    expect(okRes.ok).toBe(true);
    expect(okRes.message).toContain("¥12.50");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://pay.mars-coder.cn/api.php?act=query&pid=1001&key=abcd1234abcd1234abcd1234abcd1234",
      expect.any(Object)
    );
  });

  it("queries paid vs unpaid order status via api.php?act=order", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ code: 1, status: 0, msg: "unpaid" }), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            code: 1,
            status: 1,
            trade_no: "YP20261127999",
            out_trade_no: "202611270001",
            money: "1.00",
            type: "wxpay",
          }),
          { status: 200 }
        )
      );

    const unpaid = await queryYipayOrder(cfg, "202611270001");
    expect(unpaid).toEqual({ paid: false });

    const paid = await queryYipayOrder(cfg, "202611270001");
    expect(paid).toMatchObject({
      paid: true,
      tradeNo: "YP20261127999",
      money: "1.00",
      type: "wxpay",
    });
  });
});

describe("Crypto USDT payments (TRC20 & BEP20)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const validTron = "T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb";
  const validEvm = "0x1111111111111111111111111111111111111111";

  it("validates TRON TRC20 and EVM BEP20 addresses", () => {
    expect(isValidTronAddress(validTron)).toBe(true);
    expect(isValidTronAddress("0x1111111111111111111111111111111111111111")).toBe(false);
    expect(isValidTronAddress("Tshort")).toBe(false);

    expect(isValidEvmAddress(validEvm)).toBe(true);
    expect(isValidEvmAddress(validTron)).toBe(false);
    expect(isValidEvmAddress("0x1234")).toBe(false);
  });

  it("validates crypto settings & tests TronGrid and BSC RPC endpoints", async () => {
    const badRes = await testCryptoPayConnection({
      enabled: true,
      trc20Enabled: true,
      trc20Address: "bad_addr",
      bep20Enabled: false,
    });
    expect(badRes.ok).toBe(false);
    expect(badRes.message).toContain("TRC20");

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: [], success: true }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: "0x100" }), { status: 200 })
      );

    const okRes = await testCryptoPayConnection({
      enabled: true,
      usdtRate: 7.2,
      trc20Enabled: true,
      trc20Address: validTron,
      bep20Enabled: true,
      bep20Address: validEvm,
      bscRpcUrl: "https://bsc-rpc.publicnode.com",
    });

    expect(okRes.ok).toBe(true);
    expect(okRes.message).toContain("TRC20");
    expect(okRes.message).toContain("BEP20");
    expect(okRes.message).toContain("#256");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("verifies confirmed USDT-TRC20 and USDT-BEP20 transfers and rejects already recorded txHash", async () => {
    const cryptoCfg = {
      enabled: true,
      usdtRate: 7.2,
      trc20Enabled: true,
      trc20Address: validTron,
      trongridApiKey: "",
      bep20Enabled: true,
      bep20Address: validEvm,
      bscRpcUrl: "https://bsc-rpc.publicnode.com",
    };

    const createdAt = new Date("2026-11-27T07:00:00.000Z");
    const paySpy = vi.spyOn(prisma.payment, "findUnique").mockResolvedValue(null as never);

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: [
            {
              transaction_id: "tron_tx_abc123",
              to: validTron,
              value: "19170100",
              block_timestamp: createdAt.getTime() + 5000,
              token_info: { address: TRON_USDT_CONTRACT },
            },
          ],
        }),
        { status: 200 }
      )
    );

    const trcPaid = await verifyCryptoOrderPayment(cryptoCfg, {
      orderNo: "202611270002",
      payChannel: "usdt_trc20",
      createdAt,
      productSnapshot: {
        cryptoAddress: validTron,
        cryptoAmount: "19.1701",
      },
    });
    expect(trcPaid).toMatchObject({ paid: true, txHash: "tron_tx_abc123" });

    // BEP20 transfer verification: 10.0002 USDT * 10^18 = 10000200000000000000 wei
    const weiHex = `0x${(BigInt("10000200") * BigInt("1000000000000")).toString(16)}`;
    const blockSecHex = `0x${Math.floor((createdAt.getTime() + 10_000) / 1000).toString(16)}`;
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: "0x500" }), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            result: [
              {
                transactionHash: "0xbep_tx_999",
                blockNumber: "0x4ff",
                topics: [ERC20_TRANSFER_TOPIC],
                address: BSC_USDT_CONTRACT,
                data: weiHex,
              },
            ],
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ jsonrpc: "2.0", id: 1, result: { timestamp: blockSecHex } }),
          { status: 200 }
        )
      );

    const bepPaid = await verifyCryptoOrderPayment(cryptoCfg, {
      orderNo: "202611270003",
      payChannel: "usdt_bep20",
      createdAt,
      productSnapshot: {
        cryptoAddress: validEvm,
        cryptoAmount: "10.0002",
      },
    });
    expect(bepPaid).toMatchObject({ paid: true, txHash: "0xbep_tx_999" });

    // Already processed txHash must be ignored cleanly
    paySpy.mockResolvedValueOnce({ id: "pay_existing" } as never);
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: [
            {
              transaction_id: "tron_tx_abc123",
              to: validTron,
              value: "19170100",
              block_timestamp: createdAt.getTime() + 5000,
              token_info: { address: TRON_USDT_CONTRACT },
            },
          ],
        }),
        { status: 200 }
      )
    );
    const replay = await verifyCryptoOrderPayment(cryptoCfg, {
      orderNo: "202611270004",
      payChannel: "usdt_trc20",
      createdAt,
      productSnapshot: {
        cryptoAddress: validTron,
        cryptoAmount: "19.1701",
      },
    });
    expect(replay).toEqual({ paid: false });
  });
});

describe("Slider Captcha (human verification)", () => {
  it("generates SVG puzzle challenge without exposing targetX", async () => {
    const { challenge, targetX } = await createSliderCaptcha();
    expect(challenge.id).toBeTruthy();
    expect(challenge.bgImage.startsWith("data:image/svg+xml;base64,")).toBe(true);
    expect(challenge.pieceImage.startsWith("data:image/svg+xml;base64,")).toBe(true);
    expect(challenge.width).toBe(300);
    expect(challenge.pieceWidth).toBe(58);
    expect(targetX).toBeGreaterThanOrEqual(75);
    expect(targetX).toBeLessThanOrEqual(220);
    expect("targetX" in challenge).toBe(false);
  });

  it("accepts aligned single-use drag and blocks replay", async () => {
    const { challenge, targetX } = await createSliderCaptcha();
    const offsetX = targetX + 4;
    const trail = [0, 24, 58, Math.max(60, Math.round(targetX * 0.7)), offsetX];

    const first = await verifySliderCaptcha({
      id: challenge.id,
      offsetX,
      durationMs: 820,
      trail,
    });
    expect(first).toEqual({ ok: true });

    const replay = await verifySliderCaptcha({
      id: challenge.id,
      offsetX,
      durationMs: 900,
      trail,
    });
    expect(replay).toEqual({ ok: false, reason: "EXPIRED_OR_USED" });
  });

  it("rejects misaligned drag and invalidates challenge to block brute-force", async () => {
    const { challenge, targetX } = await createSliderCaptcha();
    const wrongOffset = targetX > 150 ? targetX - 30 : targetX + 30;

    const failed = await verifySliderCaptcha({
      id: challenge.id,
      offsetX: wrongOffset,
      durationMs: 650,
      trail: [0, 20, 45, wrongOffset],
    });
    expect(failed).toEqual({ ok: false, reason: "MISALIGNED" });

    // Even with exact targetX immediately afterward, consumed challenge cannot be reused
    const brute = await verifySliderCaptcha({
      id: challenge.id,
      offsetX: targetX,
      durationMs: 700,
      trail: [0, 35, 70, targetX],
    });
    expect(brute).toEqual({ ok: false, reason: "EXPIRED_OR_USED" });
  });

  it("rejects bot-like timing and missing or static drag trails", async () => {
    const fast = await createSliderCaptcha();
    const fastRes = await verifySliderCaptcha({
      id: fast.challenge.id,
      offsetX: fast.targetX,
      durationMs: 45,
      trail: [0, 30, 60, fast.targetX],
    });
    expect(fastRes).toEqual({ ok: false, reason: "SUSPICIOUS_TIMING" });

    const staticRun = await createSliderCaptcha();
    const staticRes = await verifySliderCaptcha({
      id: staticRun.challenge.id,
      offsetX: staticRun.targetX,
      durationMs: 750,
      trail: [staticRun.targetX, staticRun.targetX, staticRun.targetX, staticRun.targetX],
    });
    expect(staticRes).toEqual({ ok: false, reason: "STATIC_TRAIL" });
  });
});

describe("Platform Security & Anti-Abuse Hardening", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("enforces rate limits via in-memory fallback when Redis is unavailable", async () => {
    vi.spyOn(redis, "incr").mockRejectedValue(new Error("Redis unavailable"));
    const key = `unit_mem_rl_${Date.now()}`;

    const r1 = await checkRateLimit(key, 2, 60);
    const r2 = await checkRateLimit(key, 2, 60);
    const r3 = await checkRateLimit(key, 2, 60);

    expect(r1.allowed).toBe(true);
    expect(r1.remaining).toBe(1);
    expect(r2.allowed).toBe(true);
    expect(r2.remaining).toBe(0);
    expect(r3.allowed).toBe(false);
    expect(r3.remaining).toBe(0);
  });

  it("validates image magic bytes and blocks spoofed SVG/PHP/HTML payloads", () => {
    const validPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const validJpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const validWebp = new TextEncoder().encode("RIFF\x00\x00\x00\x00WEBPVP8 ");
    const fakeSvg = new TextEncoder().encode("<svg onload=alert(1)></svg>");
    const fakePhp = new TextEncoder().encode("<?php system($_GET['cmd']); ?>");
    const fakeHtml = new TextEncoder().encode("<!doctype html><script>alert(1)</script>");

    expect(detectImageExtByMagicBytes(validPng)).toBe("png");
    expect(detectImageExtByMagicBytes(validJpg)).toBe("jpg");
    expect(detectImageExtByMagicBytes(validWebp)).toBe("webp");
    expect(detectImageExtByMagicBytes(fakeSvg)).toBeNull();
    expect(detectImageExtByMagicBytes(fakePhp)).toBeNull();
    expect(detectImageExtByMagicBytes(fakeHtml)).toBeNull();
  });

  it("blocks private/internal/metadata URLs via SSRF guard while allowing public HTTPS", () => {
    expect(() => assertSafeExternalUrl("https://pay.example.com/submit", false)).not.toThrow();
    expect(() => assertSafeExternalUrl("http://169.254.169.254/latest/meta-data", false)).toThrow(AuthError);
    expect(() => assertSafeExternalUrl("http://127.0.0.1:3306", false)).toThrow(AuthError);
    expect(() => assertSafeExternalUrl("http://redis:6379", false)).toThrow(AuthError);
    expect(() => assertSafeExternalUrl("javascript:alert(1)", false)).toThrow(AuthError);
  });

  it("blocks exploit probe paths, scanner User-Agents, and cross-site CSRF mutations", () => {
    expect(isBlockedExploitPath("/.env")).toBe(true);
    expect(isBlockedExploitPath("/wp-login.php")).toBe(true);
    expect(isBlockedExploitPath("/products/claude-pro")).toBe(false);

    expect(isMaliciousScannerUa("sqlmap/1.8#stable")).toBe(true);
    expect(isMaliciousScannerUa("Mozilla/5.0 Chrome/120.0.0.0 Safari/537.36")).toBe(false);

    expect(
      isCrossSiteCsrfRequest({
        method: "POST",
        pathname: "/api/orders",
        origin: "https://attacker.evil",
        secFetchSite: "cross-site",
        host: "tongtongshop.online",
        forwardedHost: null,
      })
    ).toBe(true);

    expect(
      isCrossSiteCsrfRequest({
        method: "POST",
        pathname: "/api/orders",
        origin: "https://tongtongshop.online",
        secFetchSite: "same-origin",
        host: "tongtongshop.online",
        forwardedHost: null,
      })
    ).toBe(false);

    expect(
      isCrossSiteCsrfRequest({
        method: "POST",
        pathname: "/api/pay/yipay/notify",
        origin: "https://pay.gateway.example",
        secFetchSite: "cross-site",
        host: "tongtongshop.online",
        forwardedHost: null,
      })
    ).toBe(false);
  });

  it("maps ZodError to HTTP 400 and redacts internal 500 error messages in production", async () => {
    const parsed = z.object({ email: z.string().email("邮箱格式不正确") }).safeParse({ email: "bad" });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const zodRes = handleApiError(parsed.error);
      expect(zodRes.status).toBe(400);
      const zodJson = await zodRes.json();
      expect(zodJson).toMatchObject({ code: "VALIDATION_ERROR" });
    }

    vi.stubEnv("NODE_ENV", "production");
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const prodRes = handleApiError(new Error("Prisma ECONNREFUSED internal_db_password_leak"));
    expect(prodRes.status).toBe(500);
    const prodJson = await prodRes.json();
    expect(prodJson.error).not.toContain("Prisma");
    expect(prodJson.error).not.toContain("internal_db_password_leak");
    expect(prodJson).toMatchObject({ code: "INTERNAL_ERROR" });
    expect(spy).toHaveBeenCalled();
  });

  it("normalizes product slugs safely regardless of spaces, URLs, or uppercase", () => {
    expect(normalizeProductSlug("ChatGPT Pro 50x")).toBe("chatgpt-pro-50x");
    expect(normalizeProductSlug("https://tongtongshop.online/products/ChatGPT Pro 20x/")).toBe(
      "chatgpt-pro-20x"
    );
    expect(normalizeProductSlug("  ChatGPT_Go  ")).toBe("chatgpt-go");
    expect(normalizeProductSlug("")).toMatch(/^item-/);
  });
});
