import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getClientIp, handleApiError } from "@/lib/request";
import { getCurrentUser, verifyPassword } from "@/server/auth";
import { notifyAdmins } from "@/server/notify";
import { checkRateLimit } from "@/server/ratelimit";

const schema = z.object({
  subject: z.string().min(2).max(120),
  content: z.string().min(4).max(3000),
  orderNo: z.string().optional().nullable(),
  queryPassword: z.string().optional().nullable(),
  guestEmail: z.string().email().optional().nullable(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = await checkRateLimit(`ticket:create:${ip}`, 10, 600);
    if (!rl.allowed) {
      return NextResponse.json({ error: "提交工单过于频繁，请稍后再试" }, { status: 429 });
    }

    const body = schema.parse(await req.json());
    const user = await getCurrentUser();

    let orderId: string | null = null;
    let guestEmail = body.guestEmail?.trim().toLowerCase() ?? null;

    if (body.orderNo?.trim()) {
      const order = await prisma.order.findUnique({
        where: { orderNo: body.orderNo.trim() },
      });
      if (!order) {
        return NextResponse.json({ error: "关联订单不存在" }, { status: 404 });
      }
      if (user) {
        if (order.userId && order.userId !== user.id && user.role === "USER") {
          return NextResponse.json({ error: "无权关联该订单" }, { status: 403 });
        }
      } else {
        if (!body.queryPassword || !order.queryPasswordHash) {
          return NextResponse.json({ error: "未登录提交工单需验证订单查询密码" }, { status: 401 });
        }
        const ok = await verifyPassword(body.queryPassword.trim(), order.queryPasswordHash);
        if (!ok) {
          return NextResponse.json({ error: "订单查询密码错误" }, { status: 401 });
        }
        guestEmail = guestEmail || order.guestEmail;
      }
      orderId = order.id;
    } else if (!user) {
      return NextResponse.json({ error: "未登录用户请提供关联订单号与查询密码" }, { status: 401 });
    }

    const ticket = await prisma.ticket.create({
      data: {
        userId: user?.id ?? null,
        orderId,
        guestEmail: user ? user.email : guestEmail,
        subject: body.subject.trim(),
        status: "OPEN",
        messages: {
          create: {
            authorType: "USER",
            authorId: user?.id ?? null,
            content: body.content.trim(),
          },
        },
      },
    });

    await notifyAdmins("新售后工单", [
      `主题：${ticket.subject}`,
      `联系邮箱：${ticket.guestEmail ?? "-"}`,
    ]);

    return NextResponse.json({ id: ticket.id });
  } catch (err) {
    return handleApiError(err);
  }
}
