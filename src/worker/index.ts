import "dotenv/config";
import cron from "node-cron";
import { runAllWorkerTasks } from "@/worker/tasks";
import { prisma } from "@/lib/prisma";
import { redis } from "@/lib/redis";

console.info("[Worker] Starting AI Shop background worker...");

void runAllWorkerTasks().catch((err) => {
  console.error("[Worker] Initial run error:", err);
});

const task = cron.schedule("* * * * *", () => {
  void runAllWorkerTasks().catch((err) => {
    console.error("[Worker] Cron run error:", err);
  });
});

async function shutdown(signal: string) {
  console.info(`[Worker] Received ${signal}, shutting down...`);
  task.stop();
  await Promise.allSettled([prisma.$disconnect(), redis.quit()]);
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
