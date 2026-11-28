import "dotenv/config";
import fs from "node:fs";
import { prisma } from "../src/lib/prisma";
import { redis } from "../src/lib/redis";
import { clearSettingsCache } from "../src/server/settings";

interface ExportedSettingRow {
  key: string;
  value: unknown;
}

/**
 * Import exported system settings into the production database while keeping mockPay disabled.
 */
async function main() {
  const filePath = process.argv[2] ?? "/tmp/local-settings.json";
  if (!fs.existsSync(filePath)) {
    console.info(`[import-settings] No settings file found at ${filePath}, skipping.`);
    return;
  }

  const raw = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
  const rows = JSON.parse(raw) as ExportedSettingRow[];
  if (!Array.isArray(rows)) {
    throw new Error("Expected JSON array of { key, value } entries.");
  }

  let count = 0;
  for (const row of rows) {
    if (!row || typeof row.key !== "string" || !row.key.trim()) continue;
    const key = row.key.trim();
    const safeValue = key === "mockPay" ? { enabled: false } : row.value;
    await prisma.setting.upsert({
      where: { key },
      create: { key, value: safeValue as object },
      update: { value: safeValue as object },
    });
    count += 1;
  }

  await clearSettingsCache();
  try {
    await redis.del("settings:all");
  } catch {
    // Ignore Redis availability errors during bootstrap
  }

  console.info(`[import-settings] Synced ${count} setting entries (mockPay forced disabled).`);
}

main()
  .catch((err) => {
    console.error("[import-settings] Failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await Promise.allSettled([prisma.$disconnect(), redis.quit()]);
  });
