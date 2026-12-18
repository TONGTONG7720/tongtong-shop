import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientIp, handleApiError } from "@/lib/request";
import { recalculateAgentVipLevel } from "@/server/agent-pricing";
import { writeAdminLog } from "@/server/admin-log";
import { requireRole } from "@/server/auth";
import { getSetting } from "@/server/settings";

export async function POST(req: NextRequest) {
  try {
    const admin = await requireRole("ADMIN");
    const [agents, system] = await Promise.all([
      prisma.user.findMany({
        where: { role: { in: ["AGENT", "SUPER_AGENT"] } },
        select: { id: true },
      }),
      getSetting("agentSystem"),
    ]);

    for (const agent of agents) {
      await recalculateAgentVipLevel(prisma, agent.id, system.vipTiers);
    }

    await writeAdminLog({
      userId: admin.id,
      action: "AGENT_RECALCULATE_VIP",
      target: `count:${agents.length}`,
      ip: getClientIp(req),
    });

    return NextResponse.json({ ok: true, updated: agents.length });
  } catch (err) {
    return handleApiError(err);
  }
}
