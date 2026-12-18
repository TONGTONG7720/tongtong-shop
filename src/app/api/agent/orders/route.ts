import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/request";
import { requireAgent } from "@/server/auth";
import { getAgentOrdersData } from "@/server/agent-portal";

export async function GET(req: NextRequest) {
  try {
    const agent = await requireAgent("AGENT");
    const scope = req.nextUrl.searchParams.get("scope") || "all";
    const page = Number(req.nextUrl.searchParams.get("page") || "1") || 1;
    const pageSize = Number(req.nextUrl.searchParams.get("pageSize") || "20") || 20;
    return NextResponse.json(await getAgentOrdersData(agent, { scope, page, pageSize }));
  } catch (err) {
    return handleApiError(err);
  }
}
