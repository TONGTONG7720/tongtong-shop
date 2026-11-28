import { z } from "zod";
import { redis } from "@/lib/redis";

export interface SupplierOrderInput {
  orderNo: string;
  productName: string;
  skuName: string;
  quantity: number;
  formData: Record<string, unknown> | null;
}

export interface SupplierQueryResult {
  status: "processing" | "success" | "failed";
  receipt?: string;
}

export interface SupplierAdapter {
  key: string;
  name: string;
  configSchema: z.ZodTypeAny;
  submit(order: SupplierOrderInput, cfg: Record<string, unknown>): Promise<{ supplierOrderId: string }>;
  query(supplierOrderId: string, cfg: Record<string, unknown>): Promise<SupplierQueryResult>;
}

const emptyConfigSchema = z.object({}).passthrough();

const manualAdapter: SupplierAdapter = {
  key: "manual",
  name: "手动处理 (Manual)",
  configSchema: emptyConfigSchema,
  async submit(order) {
    return { supplierOrderId: `MANUAL-${order.orderNo}` };
  },
  async query() {
    return { status: "processing" };
  },
};

const demoQueryCounts = new Map<string, number>();

const demoAdapter: SupplierAdapter = {
  key: "demo",
  name: "演示供应商适配器 (Demo)",
  configSchema: z
    .object({
      autoCompleteOnSecondQuery: z.boolean().optional(),
      receiptTemplate: z.string().optional(),
    })
    .passthrough(),
  async submit(order) {
    const supplierOrderId = `DEMO-${order.orderNo}`;
    try {
      await redis.set(`ai_shop:demo_supplier:${supplierOrderId}`, "0", "EX", 86400);
    } catch {
      demoQueryCounts.set(supplierOrderId, 0);
    }
    return { supplierOrderId };
  },
  async query(supplierOrderId, cfg) {
    let count = (demoQueryCounts.get(supplierOrderId) ?? 0) + 1;
    try {
      count = await redis.incr(`ai_shop:demo_supplier:${supplierOrderId}`);
    } catch {
      demoQueryCounts.set(supplierOrderId, count);
    }
    if (count >= 2) {
      const tpl =
        typeof cfg.receiptTemplate === "string" && cfg.receiptTemplate
          ? cfg.receiptTemplate
          : `Demo 供应商已开通 (${supplierOrderId})`;
      return { status: "success", receipt: tpl };
    }
    return { status: "processing" };
  },
};

const registry = new Map<string, SupplierAdapter>([
  [manualAdapter.key, manualAdapter],
  [demoAdapter.key, demoAdapter],
]);

export function getSupplierAdapter(key: string | null | undefined): SupplierAdapter | null {
  if (!key) return null;
  return registry.get(key) ?? null;
}

export function listSupplierAdapters(): Array<{ key: string; name: string }> {
  return Array.from(registry.values()).map((a) => ({ key: a.key, name: a.name }));
}
