import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/request";
import { requireUser } from "@/server/auth";
import { checkRateLimit } from "@/server/ratelimit";

const schema = z.object({
  content: z.string().min(1).max(3000),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const rl = await checkRateLimit(`ticket:reply:${user.id}`, 15, 600);
    if (!rl.allowed) {
      return NextResponse.json({ error: "回复过于频繁，请稍后再试" }, { status: 429 });
    }
    const { id } = await params;
    const body = schema.parse(await req.json());

    const ticket = await prisma.ticket.findUnique({ where: { id } });
    if (!ticket) {
      return NextResponse.json({ error: "工单不存在" }, { status: 404 });
    }
    if (ticket.userId !== user.id && user.role === "USER") {
      return NextResponse.json({ error: "无权回复该工单" }, { status: 403 });
    }

    await prisma.$transaction([
      prisma.ticketMessage.create({
        data: {
          ticketId: ticket.id,
          authorType: "USER",
          authorId: user.id,
          content: body.content.trim(),
        },
      }),
      prisma.ticket.update({
        where: { id: ticket.id },
        data: { status: "OPEN" },
      }),
    ]);

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
