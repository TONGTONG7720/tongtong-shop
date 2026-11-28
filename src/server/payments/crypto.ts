import { Prisma, prisma } from "@/lib/prisma";
import { redis } from "@/lib/redis";
import type { CryptoPaySettings } from "@/server/settings";

export const TRON_USDT_CONTRACT = "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t";
export const BSC_USDT_CONTRACT = "0x55d398326f99059fF775485246999027B3197955";
export const ERC20_TRANSFER_TOPIC =
  "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

const DEFAULT_BSC_RPC = "https://bsc-rpc.publicnode.com";
const FALLBACK_BSC_RPC = "https://bsc-dataseed.binance.org";
const LOCK_PREFIX = "ai_shop:crypto_amt:";

export type CryptoNetwork = "usdt_trc20" | "usdt_bep20";

export function isValidTronAddress(addr: string): boolean {
  return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(addr.trim());
}

export function isValidEvmAddress(addr: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(addr.trim());
}

export function getAvailableCryptoChannels(cfg: CryptoPaySettings): {
  usdtTrc20: boolean;
  usdtBep20: boolean;
} {
  return {
    usdtTrc20: Boolean(cfg.enabled && cfg.trc20Enabled && isValidTronAddress(cfg.trc20Address)),
    usdtBep20: Boolean(cfg.enabled && cfg.bep20Enabled && isValidEvmAddress(cfg.bep20Address)),
  };
}

function getCryptoLockKey(network: string, address: string, amount: string): string {
  return `${LOCK_PREFIX}${network}:${address.toLowerCase()}:${amount}`;
}

async function callBscRpc<T>(
  primaryUrl: string,
  method: string,
  params: unknown[],
  timeoutMs = 7000
): Promise<T> {
  const urls = Array.from(
    new Set([primaryUrl.trim() || DEFAULT_BSC_RPC, DEFAULT_BSC_RPC, FALLBACK_BSC_RPC])
  );
  let lastError: Error | null = null;

  for (const url of urls) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        cache: "no-store",
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) {
        lastError = new Error(`BSC RPC HTTP ${res.status}`);
        continue;
      }
      const json = (await res.json()) as { result?: T; error?: { message?: string } };
      if (json.error) {
        lastError = new Error(json.error.message || "BSC RPC error");
        continue;
      }
      if (json.result !== undefined) {
        return json.result;
      }
    } catch (err) {
      lastError = err instanceof Error ? err : new Error("BSC RPC timeout");
    }
  }

  throw lastError ?? new Error("BSC RPC 请求失败");
}

function buildTronHeaders(apiKey?: string): Record<string, string> {
  const key = apiKey?.trim();
  return key ? { "TRON-PRO-API-KEY": key } : {};
}

export async function testCryptoPayConnection(
  cfg: Partial<CryptoPaySettings>
): Promise<{ ok: boolean; message: string }> {
  const trcEnabled = Boolean(cfg.trc20Enabled);
  const bepEnabled = Boolean(cfg.bep20Enabled);
  const trcAddr = (cfg.trc20Address ?? "").trim();
  const bepAddr = (cfg.bep20Address ?? "").trim();

  if (trcEnabled && trcAddr && !isValidTronAddress(trcAddr)) {
    return {
      ok: false,
      message: "USDT-TRC20 收款地址格式不正确（须为 T 开头的 34 位波场地址）",
    };
  }
  if (bepEnabled && bepAddr && !isValidEvmAddress(bepAddr)) {
    return {
      ok: false,
      message: "USDT-BEP20 收款地址格式不正确（须为 0x 开头的 42 位 BSC 地址）",
    };
  }

  const shouldTestTrc = trcEnabled && Boolean(trcAddr);
  const shouldTestBep = bepEnabled && Boolean(bepAddr);

  if (!shouldTestTrc && !shouldTestBep) {
    return {
      ok: false,
      message: "请至少启用一条链并填写有效的收款钱包地址（TRC20 T... 或 BEP20 0x...）",
    };
  }

  const notes: string[] = [];

  if (shouldTestTrc) {
    try {
      const url = `https://api.trongrid.io/v1/accounts/${encodeURIComponent(trcAddr)}/transactions/trc20?limit=1`;
      const res = await fetch(url, {
        headers: buildTronHeaders(cfg.trongridApiKey),
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        return {
          ok: false,
          message: `TronGrid 节点响应异常（HTTP ${res.status}），可配置 TronGrid API Key 或稍后重试`,
        };
      }
      const data = (await res.json()) as { data?: unknown; success?: boolean };
      if (!Array.isArray(data.data)) {
        return { ok: false, message: "TronGrid 返回结构异常，请检查 TRC20 地址或 API Key" };
      }
      notes.push("TRC20 波场节点在线 · 地址有效");
    } catch (err) {
      return {
        ok: false,
        message: `连接 TronGrid 失败：${err instanceof Error ? err.message : "网络超时"}`,
      };
    }
  }

  if (shouldTestBep) {
    try {
      const blockHex = await callBscRpc<string>(
        cfg.bscRpcUrl ?? DEFAULT_BSC_RPC,
        "eth_blockNumber",
        [],
        8000
      );
      const blockNum = Number.parseInt(blockHex, 16);
      notes.push(`BEP20 BSC 节点在线（区块 #${Number.isFinite(blockNum) ? blockNum : blockHex}）· 地址有效`);
    } catch (err) {
      return {
        ok: false,
        message: `连接 BSC RPC 节点失败：${err instanceof Error ? err.message : "网络超时"}`,
      };
    }
  }

  const rate = Number(cfg.usdtRate ?? 7.2);
  const rateText = Number.isFinite(rate) && rate > 0 ? rate.toFixed(2) : "7.20";
  return {
    ok: true,
    message: `${notes.join(" | ")}（当前汇率：1 USDT = ¥${rateText}）`,
  };
}

export async function allocateUniqueCryptoAmount(params: {
  network: CryptoNetwork;
  address: string;
  totalCny: Prisma.Decimal | number | string;
  usdtRate: number;
  ttlSeconds: number;
}): Promise<{
  cryptoNetwork: CryptoNetwork;
  cryptoAddress: string;
  cryptoAmount: string;
  cryptoRate: number;
}> {
  const address = params.address.trim();
  const safeRate = Number.isFinite(params.usdtRate) && params.usdtRate > 0 ? params.usdtRate : 7.2;
  const cnyNum = Number(params.totalCny);
  const baseCents = Math.max(1, Math.round((cnyNum / safeRate) * 100));
  const baseMicro = baseCents * 10_000;

  const pendingOrders = await prisma.order.findMany({
    where: {
      status: "PENDING",
      payChannel: params.network,
      expiresAt: { gt: new Date() },
    },
    select: { productSnapshot: true },
  });

  const usedAmounts = new Set<string>();
  for (const row of pendingOrders) {
    const snap = row.productSnapshot as Record<string, unknown> | null;
    if (
      snap &&
      typeof snap.cryptoAddress === "string" &&
      snap.cryptoAddress.trim().toLowerCase() === address.toLowerCase() &&
      typeof snap.cryptoAmount === "string"
    ) {
      usedAmounts.add(snap.cryptoAmount);
    }
  }

  for (let offset = 1; offset <= 299; offset++) {
    const candidateMicro = baseMicro + offset * 100;
    const candidate = (candidateMicro / 1_000_000).toFixed(4);
    if (usedAmounts.has(candidate)) continue;

    const lockKey = getCryptoLockKey(params.network, address, candidate);
    const locked = await redis
      .set(lockKey, "1", "EX", Math.max(120, params.ttlSeconds), "NX")
      .then((res) => res === "OK")
      .catch(() => true);

    if (locked) {
      return {
        cryptoNetwork: params.network,
        cryptoAddress: address,
        cryptoAmount: candidate,
        cryptoRate: safeRate,
      };
    }
  }

  throw new Error("当前加密货币收款通道繁忙，请 1 分钟后再试");
}

export async function releaseCryptoAmountLock(
  snapshot: Record<string, unknown> | null | undefined
): Promise<void> {
  if (!snapshot) return;
  const network = typeof snapshot.cryptoNetwork === "string" ? snapshot.cryptoNetwork : "";
  const address = typeof snapshot.cryptoAddress === "string" ? snapshot.cryptoAddress : "";
  const amount = typeof snapshot.cryptoAmount === "string" ? snapshot.cryptoAmount : "";
  if (!network || !address || !amount) return;

  await redis.del(getCryptoLockKey(network, address, amount)).catch(() => {});
}

function parseMicroUsdt(amountStr: string): bigint | null {
  const trimmed = amountStr.trim();
  if (!/^\d+(?:\.\d{1,6})?$/.test(trimmed)) return null;
  const [whole, frac = ""] = trimmed.split(".");
  return BigInt(whole) * BigInt(1_000_000) + BigInt(frac.padEnd(6, "0"));
}

export async function verifyCryptoOrderPayment(
  cfg: CryptoPaySettings,
  order: {
    orderNo: string;
    payChannel: string;
    createdAt: Date;
    productSnapshot: unknown;
  }
): Promise<
  | { paid: true; txHash: string; explorerUrl: string; raw: unknown }
  | { paid: false }
> {
  const snap = (order.productSnapshot ?? {}) as Record<string, unknown>;
  const cryptoAddress = typeof snap.cryptoAddress === "string" ? snap.cryptoAddress.trim() : "";
  const cryptoAmount = typeof snap.cryptoAmount === "string" ? snap.cryptoAmount.trim() : "";

  if (!cryptoAddress || !cryptoAmount) {
    return { paid: false };
  }

  const expectedMicro = parseMicroUsdt(cryptoAmount);
  if (expectedMicro === null || expectedMicro <= BigInt(0)) {
    return { paid: false };
  }

  const minTsMs = order.createdAt.getTime() - 15_000;

  if (order.payChannel === "usdt_trc20") {
    try {
      const url =
        `https://api.trongrid.io/v1/accounts/${encodeURIComponent(cryptoAddress)}/transactions/trc20` +
        `?only_to=true&only_confirmed=true&limit=50&contract_address=${TRON_USDT_CONTRACT}`;
      const res = await fetch(url, {
        headers: buildTronHeaders(cfg.trongridApiKey),
        cache: "no-store",
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) return { paid: false };
      const json = (await res.json()) as {
        data?: Array<{
          transaction_id?: string;
          to?: string;
          value?: string;
          block_timestamp?: number;
          token_info?: { address?: string };
        }>;
      };

      for (const tx of json.data ?? []) {
        const txId = typeof tx.transaction_id === "string" ? tx.transaction_id : "";
        if (!txId) continue;
        if (String(tx.to ?? "").trim() !== cryptoAddress) continue;
        if (String(tx.token_info?.address ?? "").trim() !== TRON_USDT_CONTRACT) continue;
        if (Number(tx.block_timestamp ?? 0) < minTsMs) continue;

        let valMicro = BigInt(0);
        try {
          valMicro = BigInt(String(tx.value ?? "0"));
        } catch {
          continue;
        }
        if (valMicro !== expectedMicro) continue;

        const exists = await prisma.payment.findUnique({ where: { tradeNo: txId } });
        if (exists) continue;

        return {
          paid: true,
          txHash: txId,
          explorerUrl: `https://tronscan.org/#/transaction/${txId}`,
          raw: tx,
        };
      }
    } catch {
      return { paid: false };
    }
    return { paid: false };
  }

  if (order.payChannel === "usdt_bep20") {
    try {
      const rpcUrl = cfg.bscRpcUrl || DEFAULT_BSC_RPC;
      const latestHex = await callBscRpc<string>(rpcUrl, "eth_blockNumber", []);
      const latestBlock = BigInt(latestHex);
      const fromBlock = latestBlock > BigInt(600) ? latestBlock - BigInt(600) : BigInt(0);
      const toTopic = `0x${"0".repeat(24)}${cryptoAddress.slice(2).toLowerCase()}`;

      const logs = await callBscRpc<
        Array<{
          transactionHash?: string;
          blockNumber?: string;
          data?: string;
        }>
      >(rpcUrl, "eth_getLogs", [
        {
          address: BSC_USDT_CONTRACT,
          fromBlock: `0x${fromBlock.toString(16)}`,
          toBlock: "latest",
          topics: [ERC20_TRANSFER_TOPIC, null, toTopic],
        },
      ]);

      const weiScale = BigInt("1000000000000");
      for (const log of logs ?? []) {
        const txHash = typeof log.transactionHash === "string" ? log.transactionHash : "";
        if (!txHash || !log.blockNumber || !log.data) continue;

        let amountWei = BigInt(0);
        try {
          amountWei = BigInt(log.data);
        } catch {
          continue;
        }
        if (amountWei % weiScale !== BigInt(0)) continue;
        if (amountWei / weiScale !== expectedMicro) continue;

        const exists = await prisma.payment.findUnique({ where: { tradeNo: txHash } });
        if (exists) continue;

        const block = await callBscRpc<{ timestamp?: string }>(rpcUrl, "eth_getBlockByNumber", [
          log.blockNumber,
          false,
        ]);
        const blockTsMs = Number(BigInt(block?.timestamp ?? "0x0")) * 1000;
        if (blockTsMs < minTsMs) continue;

        return {
          paid: true,
          txHash,
          explorerUrl: `https://bscscan.com/tx/${txHash}`,
          raw: log,
        };
      }
    } catch {
      return { paid: false };
    }
    return { paid: false };
  }

  return { paid: false };
}
