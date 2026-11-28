import nodemailer from "nodemailer";
import { prisma } from "@/lib/prisma";
import { getSetting } from "@/server/settings";

export async function sendMail(params: {
  to: string;
  subject: string;
  html: string;
  text?: string;
}): Promise<{ sent: boolean; reason?: string }> {
  const smtp = await getSetting("smtp");
  if (!smtp.enabled || !smtp.host || !smtp.user) {
    console.info(`[Mail Skipped - SMTP disabled] To: ${params.to} | Subject: ${params.subject}`);
    return { sent: false, reason: "SMTP_DISABLED" };
  }

  const transporter = nodemailer.createTransport({
    host: smtp.host,
    port: Number(smtp.port) || 465,
    secure: smtp.secure,
    auth: {
      user: smtp.user,
      pass: smtp.pass,
    },
  });

  const fromAddress = smtp.fromEmail || smtp.user;
  const from = smtp.fromName ? `"${smtp.fromName}" <${fromAddress}>` : fromAddress;

  await transporter.sendMail({
    from,
    to: params.to,
    subject: params.subject,
    html: params.html,
    text: params.text,
  });

  return { sent: true };
}

export async function notifyTelegram(text: string): Promise<boolean> {
  const bots = await getSetting("bots");
  if (!bots.telegramEnabled || !bots.telegramBotToken || !bots.telegramChatId) {
    return false;
  }
  try {
    const res = await fetch(
      `https://api.telegram.org/bot${bots.telegramBotToken}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: bots.telegramChatId,
          text,
          parse_mode: "Markdown",
        }),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function notifyWecom(markdown: string): Promise<boolean> {
  const bots = await getSetting("bots");
  if (!bots.wecomEnabled || !bots.wecomWebhookUrl) {
    return false;
  }
  try {
    const res = await fetch(bots.wecomWebhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        msgtype: "markdown",
        markdown: { content: markdown },
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function notifyAdmins(title: string, lines: string[]): Promise<void> {
  const body = [`**${title}**`, ...lines].join("\n");
  await Promise.allSettled([notifyTelegram(body), notifyWecom(body)]);
}

export async function sendOrderDeliveryEmail(orderId: string): Promise<void> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      user: { select: { email: true } },
      sharedSeats: { include: { account: true } },
    },
  });
  if (!order) return;

  const recipient = order.user?.email ?? order.guestEmail;
  if (!recipient) return;

  const site = await getSetting("site");
  const snapshot = (order.productSnapshot as { productName?: string; skuName?: string }) ?? {};
  const productTitle = `${snapshot.productName ?? "AI 会员"} - ${snapshot.skuName ?? ""}`.trim();

  let detailHtml = "";
  if (order.deliveryContent) {
    detailHtml += `<pre style="background:#111;color:#f5f5f5;padding:12px;border-radius:8px;white-space:pre-wrap;">${escapeHtml(order.deliveryContent)}</pre>`;
  }
  if (order.receipt) {
    detailHtml += `<p><strong>处理回执：</strong>${escapeHtml(order.receipt)}</p>`;
  }
  if (order.sharedSeats.length > 0) {
    const seat = order.sharedSeats[0];
    detailHtml += `<div style="background:#111;color:#f5f5f5;padding:12px;border-radius:8px;">
      <p>账号：${escapeHtml(seat.account.username)}</p>
      <p>密码：${escapeHtml(seat.account.password)}</p>
      <p>到期时间：${seat.endAt ? seat.endAt.toISOString().slice(0, 10) : "-"}</p>
    </div>`;
  }

  const appUrl = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");

  await sendMail({
    to: recipient,
    subject: `[${site.name}] 订单 ${order.orderNo} 已发货 / 开通完成`,
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto;">
        <h2>订单已完成：${escapeHtml(productTitle)}</h2>
        <p>订单号：<strong>${escapeHtml(order.orderNo)}</strong></p>
        <p>实付金额：¥${order.totalAmount.toString()}</p>
        ${detailHtml}
        <p style="margin-top:16px;">
          <a href="${appUrl}/orders/${order.orderNo}">点击查看订单详情</a>
        </p>
      </div>
    `,
  });
}

export async function sendSeatExpiryReminderEmail(seatId: string): Promise<boolean> {
  const seat = await prisma.sharedSeat.findUnique({
    where: { id: seatId },
    include: {
      user: { select: { email: true } },
      order: { select: { orderNo: true, guestEmail: true, productSnapshot: true } },
    },
  });
  if (!seat) return false;
  const recipient = seat.user?.email ?? seat.order.guestEmail;
  if (!recipient) return false;

  const site = await getSetting("site");
  const snapshot = (seat.order.productSnapshot as { productName?: string }) ?? {};
  const appUrl = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");

  const res = await sendMail({
    to: recipient,
    subject: `[${site.name}] 共享账号座位即将到期提醒`,
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto;">
        <h2>您的共享座位即将到期</h2>
        <p>商品：${escapeHtml(snapshot.productName ?? "共享账号")}</p>
        <p>订单号：${escapeHtml(seat.order.orderNo)}</p>
        <p>到期时间：${seat.endAt ? seat.endAt.toISOString().slice(0, 10) : "-"}</p>
        <p>如需继续使用，请前往会员中心续费或购买新座位：<a href="${appUrl}/user/seats">${appUrl}/user/seats</a></p>
      </div>
    `,
  });

  return res.sent || res.reason === "SMTP_DISABLED";
}

function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
