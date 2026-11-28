import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getClientIp, handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";
import { writeAdminLog } from "@/server/admin-log";

const schema = z.object({
  productId: z.string().min(1),
  username: z.string().min(1),
  password: z.string().min(1),
  extraInfo: z.string().optional().nullable(),
  maxSeats: z.number().int().min(1).default(5),
  expiresAt: z.string().min(1),
  status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE"),
});

export async function GET() {
  try {
    await requireRole("ADMIN");
    const items = await prisma.sharedAccount.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        product: { select: { name: true } },
        seats: {
          orderBy: { createdAt: "desc" },
          include: {
            user: { select: { email: true } },
            order: { select: { orderNo: true, guestEmail: true } },
          },
        },
      },
    });
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireRole("ADMIN");
    const body = schema.parse(await req.json());
    const item = await prisma.sharedAccount.create({
      data: {
        productId: body.productId,
        username: body.username.trim(),
        password: body.password.trim(),
        extraInfo: body.extraInfo ?? null,
        maxSeats: body.maxSeats,
        expiresAt: new Date(body.expiresAt),
        status: body.status,
      },
    });
    await writeAdminLog({
      userId: admin.id,
      action: "SHARED_ACCOUNT_CREATE",
      target: item.id,
      detail: { username: item.username, maxSeats: item.maxSeats },
      ip: getClientIp(req),
    });
    return NextResponse.json({ item });
  } catch (err) {
    return handleApiError(err);
  }
}
