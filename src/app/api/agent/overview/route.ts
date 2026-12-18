import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/request";
import { requireAgent } from "@/server/auth";
import { getAgentOverviewData } from "@/server/agent-portal";

export async function GET() {
  try {
    const agent = await requireAgent("AGENT");
    const data = await getAgentOverviewData(agent);
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}
