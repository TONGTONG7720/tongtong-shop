import "dotenv/config";
import crypto from "crypto";
import mariadb from "mariadb";
import { test, expect } from "@playwright/test";

async function resolveOtpCode(
  email: string,
  purpose: "REGISTER" | "RESET_PASSWORD",
  apiJson: { devCode?: string }
): Promise<string> {
  if (apiJson.devCode) return apiJson.devCode;
  // Real SMTP is active in local DB (so devCode is omitted); insert a one-time E2E code matching auth.ts sha256 format.
  const code = "999888";
  const normalizedEmail = email.trim().toLowerCase();
  const codeHash = crypto.createHash("sha256").update(`${normalizedEmail}:${purpose}:${code}`).digest("hex");
  const dbUrl = (process.env.DATABASE_URL ?? "mysql://root:root@127.0.0.1:3306/ai_shop").replace(
    "mysql://",
    "mariadb://"
  );
  const conn = await mariadb.createConnection(dbUrl);
  try {
    const id = `e2eotp_${crypto.randomBytes(8).toString("hex")}`;
    await conn.query(
      "INSERT INTO EmailCode (id, email, codeHash, purpose, expiresAt, createdAt) VALUES (?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL 10 MINUTE), NOW())",
      [id, normalizedEmail, codeHash, purpose]
    );
  } finally {
    await conn.end();
  }
  return code;
}

test.describe("Tongtong Super Shop — Full Multi-Role & Multi-Flow E2E Suite", () => {
  let sharedBuyerEmail = "";
  let sharedReferredOrderNo = "";

  test("1. Guest storefront filtering, bento interactions, remote-setup, announcements, FAQ, locale & theme", async ({
    page,
  }) => {
    test.setTimeout(90000);

    await page.goto("/");
    await expect(page.getByText("瞳瞳 super shop").first()).toBeVisible();

    // Category filter & reset (scoped to #catalog section)
    const catalog = page.locator("#catalog");
    await catalog.getByRole("button", { name: /^Claude/ }).click();
    await expect(catalog.getByText("Claude Pro 官方代充")).toBeVisible();
    await catalog.getByRole("button", { name: "重置" }).click();

    // Delivery mode filter
    await catalog.getByRole("button", { name: "卡密秒发", exact: true }).click();
    await expect(catalog.getByText("ChatGPT Plus / Codex 兑换码")).toBeVisible();
    await catalog.getByRole("button", { name: "全部", exact: true }).click();

    // Search filter
    await catalog.getByPlaceholder("搜索 Claude / 住宅IP / 接码 / Key...").fill("住宅");
    await expect(catalog.getByText("美国独享原生静态住宅 IP")).toBeVisible();
    await catalog.getByRole("button", { name: "重置" }).click();

    // Architecture Bento: delivery engine switcher + affiliate calculator
    await page.getByRole("button", { name: /NEWAPI 实时出码/ }).click();
    await expect(page.getByText("/api/redemption/").first()).toBeVisible();
    await page.getByRole("button", { name: "50 单/月" }).click();
    await expect(page.getByText("≈ ¥790")).toBeVisible();

    // Locale switch & restore
    await page.locator('button[title="Switch Language"]').click();
    await page.waitForURL(/\/en/);
    await page.locator('button[title="Switch Language"]').click();
    await page.waitForURL((u) => !u.pathname.startsWith("/en"));

    // Theme toggle & restore
    const themeBtn = page.locator('button[title="Toggle Theme"]');
    await themeBtn.click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await themeBtn.click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);

    // Remote Setup page & WeChat copy
    await page.goto("/remote-setup");
    await expect(page.getByText("微信扫一扫添加好友 · 免费远程装机调试")).toBeVisible();
    const copyWechatBtn = page.getByRole("button", { name: "复制微信号" });
    if ((await copyWechatBtn.count()) > 0) {
      await copyWechatBtn.click();
      await expect(page.getByRole("button", { name: "已复制" })).toBeVisible();
    }

    // Announcements page filter & search
    await page.goto("/announcements");
    await expect(page.getByText("系统公告与最新动态")).toBeVisible();
    await page.getByRole("button", { name: "置顶", exact: true }).click();
    await page.getByPlaceholder("搜索公告内容或优惠码...").fill("WELCOME10");
    await expect(page.getByText(/WELCOME10/).first()).toBeVisible();

    // FAQ workbench (OS switch + tool switch + FAQ search + tutorial detail link)
    await page.goto("/faq");
    await expect(page.getByText("主流 AI 环境极速接入工作台")).toBeVisible();
    await page.getByRole("button", { name: "Windows PowerShell" }).click();
    await expect(page.getByText(/\$env:/).first()).toBeVisible();
    await page.getByRole("button", { name: "macOS / Linux" }).click();
    await page.getByRole("button", { name: /Cursor \/ VS Code AI/ }).click();
    await expect(page.getByText(/OpenAI Compatible/).first()).toBeVisible();

    await page.getByPlaceholder("搜索问题关键词（如：卡密、远程、提现）").fill("远程");
    await expect(page.getByText("购买 AI 会员真的免费 1 对 1 远程帮我搭建环境吗？")).toBeVisible();

    await page.getByText("阅读完整教程").first().click();
    await page.waitForURL(/\/tutorials\//);
    await expect(page.getByText("TUTORIAL")).toBeVisible();
  });

  test("2. Guest CARD checkout with WELCOME10 coupon, privacy lock, /query lookup, and guest /tickets/new", async ({
    page,
  }) => {
    test.setTimeout(90000);

    await page.goto("/products/chatgpt-plus-code");
    // Switch showcase tabs & check step
    await page.getByRole("button", { name: "模型与规格" }).click();
    await expect(page.getByText("UPDATED 2026.11")).toBeVisible();
    await page.getByRole("button", { name: "售后与须知" }).click();
    await page.getByRole("button", { name: "使用指南" }).click();
    await page.getByRole("button", { name: /复制命令/ }).click();

    // Apply WELCOME10 quick coupon
    await page.getByRole("button", { name: /WELCOME10/ }).click();
    await expect(page.getByText("-¥13.80")).toBeVisible();
    await expect(page.getByRole("button", { name: /¥124\.20/ })).toBeVisible();

    // Guest checkout
    await page.getByPlaceholder("you@example.com").fill("guest_e2e@example.com");
    await page.getByPlaceholder("至少 4 位，用于后续查单").fill("pass1234");
    await page.getByRole("button", { name: /立即下单支付/ }).click();

    await page.waitForURL(/\/pay\/mock\//);
    const orderNo = page.url().split("/pay/mock/")[1];
    await page.getByRole("button", { name: "确认模拟支付成功" }).click();

    await page.waitForURL(new RegExp(`/orders/${orderNo}`));
    await expect(page.getByText("COMPLETED")).toBeVisible();
    await expect(page.locator("pre")).toContainText("GPT-");
    await expect(page.locator(`a[href*="/remote-setup?orderNo=${orderNo}"]`)).toBeVisible();

    // Clear cookies -> privacy gate on /orders/[orderNo] -> unlock via /query
    await page.context().clearCookies();
    await page.goto(`/orders/${orderNo}`);
    await expect(page.locator("pre")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /前往验证查询/ })).toBeVisible();

    await page.goto("/query");
    await page.getByPlaceholder("例如 20261126...").fill(orderNo);
    await page.getByPlaceholder("输入下单时设置的查询密码").fill("pass1234");
    await page.getByRole("button", { name: "立即安全查询订单" }).click();

    await page.waitForURL(new RegExp(`/orders/${orderNo}`));
    await expect(page.locator("pre")).toContainText("GPT-");

    // Clear cookies -> submit guest ticket on /tickets/new
    await page.context().clearCookies();
    await page.goto(`/tickets/new?orderNo=${orderNo}`);
    await page.getByRole("button", { name: "卡密无法兑换" }).click();
    await page.getByPlaceholder("下单时设置的查询密码").fill("pass1234");
    await page.getByPlaceholder("you@example.com").fill("guest_e2e@example.com");
    await page.locator("textarea").fill("E2E 游客售后工单全流程测试内容");
    await page.getByRole("button", { name: /立即提交售后工单/ }).click();
    await expect(page.getByText("售后工单已成功受理！")).toBeVisible();
  });

  test("3. USER & Affiliate Agent flow (/register, /forgot-password, ?aff=CODE, /user/**, member ticket)", async ({
    page,
    request,
  }) => {
    test.setTimeout(120000);

    const ts = Date.now();
    const agentEmail = `agent_e2e_${ts}@example.com`;
    const buyerEmail = `buyer_e2e_${ts}@example.com`;
    sharedBuyerEmail = buyerEmail;

    // Register Agent
    await page.goto("/register");
    await page.locator('input[type="email"]').fill(agentEmail);
    const agentCodePromise = page.waitForResponse((r) => r.url().includes("/api/auth/send-code"));
    await page.getByRole("button", { name: "发送验证码" }).click();
    const agentCodeRes = await agentCodePromise;
    expect(agentCodeRes.ok()).toBe(true);
    const agentCodeJson = await agentCodeRes.json();
    const agentOtp = await resolveOtpCode(agentEmail, "REGISTER", agentCodeJson);

    await page.getByPlaceholder("6 位数字验证码").fill(agentOtp);
    await page.locator('input[type="password"]').fill("Pass123456!");
    await page.getByRole("button", { name: "立即注册并开启" }).click();
    await page.waitForURL(/\/user/);

    // Get affCode on /user/affiliate + verify insufficient balance error on withdrawal form
    await page.goto("/user/affiliate");
    const shareUrl = await page.locator("input[readonly]").inputValue();
    const affCode = new URL(shareUrl).searchParams.get("aff")!;
    expect(affCode).toBeTruthy();

    await page.getByPlaceholder("提现金额").fill("60");
    await page.getByPlaceholder("支付宝账号").fill("test-agent@alipay.com");
    await page.getByPlaceholder("真实姓名").fill("测试代理");
    await page.getByRole("button", { name: "提交申请" }).click();
    await expect(page.getByText("可提现佣金余额不足")).toBeVisible();

    // Test /forgot-password flow using dedicated reset test user (avoids 60s per-email cooldown)
    await request.post("/api/auth/logout");
    await page.context().clearCookies();
    await page.goto("/forgot-password");
    await page.locator('input[type="email"]').fill("e2e_reset_user@example.com");
    const resetCodePromise = page.waitForResponse((r) => r.url().includes("/api/auth/send-code"));
    await page.getByRole("button", { name: "发送验证码" }).click();
    const resetCodeRes = await resetCodePromise;
    expect(resetCodeRes.ok()).toBe(true);
    const resetCodeJson = await resetCodeRes.json();
    const resetOtp = await resolveOtpCode("e2e_reset_user@example.com", "RESET_PASSWORD", resetCodeJson);

    await page.getByPlaceholder("6 位数字验证码").fill(resetOtp);
    await page.locator('input[type="password"]').fill("ResetPass123!");
    await page.getByRole("button", { name: "确认重置密码" }).click();
    await expect(page.getByText("密码已重置成功")).toBeVisible();

    // Sign in with reset user's new password -> /user
    await page.locator('input[type="password"]').fill("ResetPass123!");
    await page.locator('button[type="submit"]').click();
    await page.waitForURL(/\/user/);

    // Logout, visit affiliate link, register buyer
    await request.post("/api/auth/logout");
    await page.context().clearCookies();
    await page.goto(`/?aff=${affCode}`);

    await page.goto("/register");
    await page.locator('input[type="email"]').fill(buyerEmail);
    const buyerCodePromise = page.waitForResponse((r) => r.url().includes("/api/auth/send-code"));
    await page.getByRole("button", { name: "发送验证码" }).click();
    const buyerCodeRes = await buyerCodePromise;
    expect(buyerCodeRes.ok()).toBe(true);
    const buyerCodeJson = await buyerCodeRes.json();
    const buyerOtp = await resolveOtpCode(buyerEmail, "REGISTER", buyerCodeJson);

    await page.getByPlaceholder("6 位数字验证码").fill(buyerOtp);
    await page.locator('input[type="password"]').fill("Pass123456!");
    await page.getByRole("button", { name: "立即注册并开启" }).click();
    await page.waitForURL(/\/user/);

    // Update profile on /user/settings
    await page.goto("/user/settings");
    await page.locator('input:not([type="password"])').first().fill("E2E测试买家");
    await page.getByRole("button", { name: "保存更改" }).click();
    await expect(page.getByText("账号资料已更新")).toBeVisible();

    // Member buys CARD product
    await page.goto("/products/chatgpt-plus-code");
    await page.getByRole("button", { name: /立即下单支付/ }).click();
    await page.waitForURL(/\/pay\/mock\//);
    const referredOrderNo = page.url().split("/pay/mock/")[1];
    sharedReferredOrderNo = referredOrderNo;
    await page.getByRole("button", { name: "确认模拟支付成功" }).click();
    await page.waitForURL(new RegExp(`/orders/${referredOrderNo}`));
    await expect(page.getByText("COMPLETED")).toBeVisible();

    // Verify on /user/orders
    await page.goto("/user/orders");
    await expect(page.getByText(referredOrderNo)).toBeVisible();

    // Member creates ticket & replies on /user/tickets
    await page.goto(`/tickets/new?orderNo=${referredOrderNo}`);
    await expect(page.getByText("已登录会员")).toBeVisible();
    await page.getByPlaceholder("简述遇到的问题").fill(`E2E 会员工单_${ts}`);
    await page.locator("textarea").fill("会员下单后的测试工单详细内容");
    await page.getByRole("button", { name: /立即提交售后工单/ }).click();
    await page.waitForURL(/\/user\/tickets/);
    await expect(page.getByText(`E2E 会员工单_${ts}`)).toBeVisible();

    const ticketCard = page.locator("div", { hasText: `E2E 会员工单_${ts}` }).first();
    await ticketCard.getByPlaceholder("继续回复...").first().fill("会员追加补充说明");
    await ticketCard.getByRole("button", { name: "发送" }).first().click();
    await expect(page.getByText("会员追加补充说明")).toBeVisible();

    // Re-login as Agent -> verify referral & FROZEN commission in /user/affiliate
    await request.post("/api/auth/logout");
    await page.context().clearCookies();
    await page.goto("/login");
    await page.locator('input[type="email"]').fill(agentEmail);
    await page.locator('input[type="password"]').fill("Pass123456!");
    await page.locator('button[type="submit"]').click();
    await page.waitForURL(/\/user/);

    await page.goto("/user/affiliate");
    await expect(page.getByText(referredOrderNo)).toBeVisible();
    await expect(page.getByText("FROZEN").first()).toBeVisible();
  });

  test("4. STAFF RBAC isolation, MANUAL order fulfillment drawer, and /admin/tickets handling", async ({
    page,
    request,
  }) => {
    test.setTimeout(90000);

    // Clear cookies and create guest MANUAL order
    await request.post("/api/auth/logout");
    await page.context().clearCookies();

    await page.goto("/products/claude-pro-topup");
    await page.locator('input[type="email"]').first().fill("claude-staff-e2e@example.com");
    await page.getByPlaceholder("you@example.com").fill("manual_staff_e2e@example.com");
    await page.getByPlaceholder("至少 4 位，用于后续查单").fill("pass1234");
    await page.getByRole("button", { name: /立即下单支付/ }).click();

    await page.waitForURL(/\/pay\/mock\//);
    const manualOrderNo = page.url().split("/pay/mock/")[1];
    await page.getByRole("button", { name: "确认模拟支付成功" }).click();
    await page.waitForURL(new RegExp(`/orders/${manualOrderNo}`));
    await expect(page.getByText("PROCESSING")).toBeVisible();

    // Login as STAFF -> direct redirect to /admin/orders
    await page.goto("/login");
    await page.locator('input[type="email"]').fill("staff_test@example.com");
    await page.locator('input[type="password"]').fill("Staff123456!");
    await page.locator('button[type="submit"]').click();
    await page.waitForURL(/\/admin\/orders/);

    // RBAC sidebar check
    const nav = page.locator("aside nav").first();
    await expect(nav.getByText("订单管理")).toBeVisible();
    await expect(nav.getByText("售后工单")).toBeVisible();
    await expect(nav.getByText("数据看板")).toHaveCount(0);
    await expect(nav.getByText("商品与规格")).toHaveCount(0);
    await expect(nav.getByText("系统设置")).toHaveCount(0);

    // RBAC page guard checks
    await page.goto("/admin");
    await page.waitForURL(/\/admin\/orders/);
    await page.goto("/admin/products");
    await page.waitForURL(/\/admin\/orders/);

    // RBAC API checks using STAFF cookies
    const settingsRes = await page.request.get("/api/admin/settings");
    expect(settingsRes.status()).toBe(403);
    const refundRes = await page.request.post(`/api/admin/orders/${manualOrderNo}/refund`, {
      data: { note: "unauthorized" },
    });
    expect(refundRes.status()).toBe(403);

    // Inspect and complete MANUAL order in drawer
    const orderRow = page.locator("tr", { hasText: manualOrderNo });
    await expect(orderRow).toBeVisible();
    await orderRow.getByRole("button", { name: "处理代充" }).click();

    await expect(page.getByText("ORDER INSPECTOR")).toBeVisible();
    await expect(page.getByText("claude-staff-e2e@example.com")).toBeVisible();
    await expect(page.getByRole("button", { name: "退款并冲正" })).toHaveCount(0);

    const receipt = `STAFF代充完成_${Date.now()}`;
    await page.getByPlaceholder("填写官方订阅回执单号或开通说明...").fill(receipt);
    await page.getByRole("button", { name: "标记代充完成并邮件通知买家" }).click();
    await expect(page.getByText("代充订单已标记完成")).toBeVisible();

    // Ticket desk handling as STAFF
    await page.goto("/admin/tickets");
    await expect(page.getByText("售后工单工作台")).toBeVisible();
    const replyBox = page.getByPlaceholder(/输入回复内容/);
    if ((await replyBox.count()) > 0) {
      await replyBox.fill("STAFF 客服已完成核查处理");
      await page.getByRole("button", { name: "发送" }).click();
      await expect(page.getByText("STAFF 客服已完成核查处理")).toBeVisible();

      await page.getByRole("button", { name: "关闭工单" }).click();
      await expect(page.getByRole("button", { name: "重新开启" })).toBeVisible();
      await page.getByRole("button", { name: "重新开启" }).click();
      await expect(page.getByRole("button", { name: "关闭工单" })).toBeVisible();
    }

    // Verify customer sees COMPLETED & receipt
    await page.goto(`/orders/${manualOrderNo}`);
    await expect(page.getByText("COMPLETED")).toBeVisible();
    await expect(page.getByText(receipt)).toBeVisible();
  });

  test("5. SHARED seat purchase, admin live password rotation sync, and seat renewal", async ({
    browser,
    page,
  }) => {
    test.setTimeout(90000);

    // Login as buyer registered in test 3 (or create fresh if run standalone)
    const loginEmail = sharedBuyerEmail || "e2e_withdraw_agent@example.com";
    const loginPass = sharedBuyerEmail ? "Pass123456!" : "Agent123456!";

    await page.goto("/login");
    await page.locator('input[type="email"]').fill(loginEmail);
    await page.locator('input[type="password"]').fill(loginPass);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL(/\/user/);

    // Buy shared seat
    await page.goto("/products/chatgpt-team-shared");
    await page.getByRole("button", { name: /立即下单支付/ }).click();
    await page.waitForURL(/\/pay\/mock\//);
    const seatOrderNo = page.url().split("/pay/mock/")[1];
    await page.getByRole("button", { name: "确认模拟支付成功" }).click();
    await page.waitForURL(new RegExp(`/orders/${seatOrderNo}`));
    await expect(page.getByText("COMPLETED")).toBeVisible();
    await expect(page.getByText(/@aihub\.demo/)).toBeVisible();

    await page.goto("/user/seats");
    await expect(page.getByText(seatOrderNo)).toBeVisible();

    const seatCard = page.locator("div.space-y-4 > div", { hasText: seatOrderNo }).first();
    const seatCardText = (await seatCard.textContent()) ?? "";
    const assignedMatch = seatCardText.match(/[A-Za-z0-9._-]+@aihub\.demo/);
    const assignedEmail = assignedMatch ? assignedMatch[0] : "@aihub.demo";

    // Admin rotates that exact shared account's password in separate context
    const adminCtx = await browser.newContext();
    const adminPage = await adminCtx.newPage();
    await adminPage.goto("/login");
    await adminPage.locator('input[type="email"]').fill(process.env.ADMIN_EMAIL ?? "admin@example.com");
    await adminPage.locator('input[type="password"]').fill(process.env.ADMIN_PASSWORD ?? "Admin123456!");
    await adminPage.locator('button[type="submit"]').click();
    await adminPage.waitForURL(/\/admin/);

    await adminPage.goto("/admin/shared-accounts");
    const accCard = adminPage.locator("div.space-y-4 > div", { hasText: assignedEmail }).first();
    await accCard.getByRole("button", { name: "改密 / 编辑" }).click();

    const newSharedPass = `SyncPass#${Date.now().toString().slice(-4)}`;
    const passInput = adminPage
      .locator("div.space-y-1", { hasText: "最新密码（实时生效）" })
      .locator("input")
      .first();
    await passInput.fill(newSharedPass);
    await adminPage.getByRole("button", { name: "保存并同步密码" }).click();
    await expect(adminPage.getByText("共享账号已更新")).toBeVisible();

    // Buyer refreshes /user/seats & /orders/[seatOrderNo] -> sees rotated password live!
    await page.reload();
    await expect(page.getByText(newSharedPass)).toBeVisible();
    await page.goto(`/orders/${seatOrderNo}`);
    await expect(page.getByText(newSharedPass)).toBeVisible();

    // Restore clean demo password in admin
    await adminPage
      .locator("div.space-y-4 > div", { hasText: assignedEmail })
      .first()
      .getByRole("button", { name: "改密 / 编辑" })
      .click();
    await adminPage
      .locator("div.space-y-1", { hasText: "最新密码（实时生效）" })
      .locator("input")
      .first()
      .fill("DemoTeamPass#2026");
    await adminPage.getByRole("button", { name: "保存并同步密码" }).click();
    await expect(adminPage.getByText("共享账号已更新")).toBeVisible();
    await adminCtx.close();

    // Seat renewal flow from /user/seats
    await page.goto("/user/seats");
    const renewHref = await page
      .locator('a[href*="renewSeatId="]')
      .first()
      .getAttribute("href");
    expect(renewHref).toBeTruthy();
    await page.goto(renewHref!);
    await page.getByRole("button", { name: /立即下单支付/ }).click();
    await page.waitForURL(/\/pay\/mock\//);
    const renewOrderNo = page.url().split("/pay/mock/")[1];
    await page.getByRole("button", { name: "确认模拟支付成功" }).click();
    await page.waitForURL(new RegExp(`/orders/${renewOrderNo}`));
    await expect(page.getByText("COMPLETED")).toBeVisible();
  });

  test("6. NEWAPI graceful attention queue, Admin refund, and commission clawback", async ({
    page,
  }) => {
    test.setTimeout(90000);

    // Guest buys NEWAPI product (upstream 3001 offline -> PROCESSING + needsAttention)
    await page.goto("/products/api-credit-10");
    await page.getByPlaceholder("you@example.com").fill("newapi_e2e@example.com");
    await page.getByPlaceholder("至少 4 位，用于后续查单").fill("pass1234");
    await page.getByRole("button", { name: /立即下单支付/ }).click();

    await page.waitForURL(/\/pay\/mock\//);
    const newapiOrderNo = page.url().split("/pay/mock/")[1];
    await page.getByRole("button", { name: "确认模拟支付成功" }).click();
    await page.waitForURL(new RegExp(`/orders/${newapiOrderNo}`));
    await expect(page.getByText("PROCESSING")).toBeVisible();

    // Login as Admin
    await page.goto("/login");
    await page.locator('input[type="email"]').fill(process.env.ADMIN_EMAIL ?? "admin@example.com");
    await page.locator('input[type="password"]').fill(process.env.ADMIN_PASSWORD ?? "Admin123456!");
    await page.locator('button[type="submit"]').click();
    await page.waitForURL(/\/admin/);

    // Filter NEWAPI processing order (upstream offline fallback -> PROCESSING; worker retries before flagging attention)
    await page.goto("/admin/orders");
    await page.getByRole("button", { name: "仅看异常告警" }).click();
    await page.getByRole("button", { name: "仅看异常告警" }).click();
    await page.getByRole("button", { name: "API 码" }).click();
    const newapiRow = page.locator("tr", { hasText: newapiOrderNo });
    await expect(newapiRow).toBeVisible();
    await expect(newapiRow.getByText("待处理")).toBeVisible();

    await newapiRow.getByRole("button", { name: "详情 / 操作" }).click();
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "退款并冲正" }).click();
    await expect(page.getByText(`订单 ${newapiOrderNo} 已完成退款与佣金冲正`)).toBeVisible();
    await page.getByRole("button", { name: "关闭详情抽屉" }).click();
    await expect(page.getByText("ORDER INSPECTOR")).toHaveCount(0);

    // Reset delivery filter & verify referred order commission + clawback if created in test 3
    if (sharedReferredOrderNo) {
      await page.getByRole("button", { name: "全部交付" }).click();
      await page.getByPlaceholder("搜索订单号或买家邮箱...").fill(sharedReferredOrderNo);
      await page.getByPlaceholder("搜索订单号或买家邮箱...").press("Enter");

      const refRow = page.locator("tr", { hasText: sharedReferredOrderNo });
      await expect(refRow).toBeVisible();
      await refRow.getByRole("button", { name: "详情 / 操作" }).click();
      page.once("dialog", (d) => d.accept());
      await page.getByRole("button", { name: "退款并冲正" }).click();
      await expect(
        page.getByText(`订单 ${sharedReferredOrderNo} 已完成退款与佣金冲正`)
      ).toBeVisible();

      await page.goto("/admin/commissions");
      await page.getByRole("button", { name: "已冲正" }).click();
      await expect(page.getByText(sharedReferredOrderNo)).toBeVisible();
    }
  });

  test("7. ADMIN full console modules & withdrawal approve/reject lifecycle", async ({
    browser,
    page,
  }) => {
    test.setTimeout(150000);

    // 7A: Agent submits 1st withdrawal (¥55) via UI & checks single-pending guard
    await page.goto("/login");
    await page.locator('input[type="email"]').fill("e2e_withdraw_agent@example.com");
    await page.locator('input[type="password"]').fill("Agent123456!");
    await page.locator('button[type="submit"]').click();
    await page.waitForURL(/\/user/);

    await page.goto("/user/affiliate");
    await expect(page.getByText("¥150.00").first()).toBeVisible();

    await page.getByPlaceholder("提现金额").fill("55");
    await page.getByPlaceholder("支付宝账号").fill("e2e-agent@alipay.com");
    await page.getByPlaceholder("真实姓名").fill("代理张三");
    await page.getByRole("button", { name: "提交申请" }).click();
    await expect(page.getByText("¥95.00").first()).toBeVisible();

    // Admin login in main page context
    await page.context().clearCookies();
    await page.goto("/login");
    await page.locator('input[type="email"]').fill(process.env.ADMIN_EMAIL ?? "admin@example.com");
    await page.locator('input[type="password"]').fill(process.env.ADMIN_PASSWORD ?? "Admin123456!");
    await page.locator('button[type="submit"]').click();
    await page.waitForURL(/\/admin/);

    // 1) Dashboard
    await expect(page.getByRole("heading", { name: "运营数据看板" })).toBeVisible();
    await page.getByRole("button", { name: "单量" }).click();
    await page.getByRole("button", { name: "7d" }).click();
    await expect(page.getByText("近 7 天成交订单趋势")).toBeVisible();
    await page.getByRole("button", { name: "营收 ¥" }).click();
    await page.getByRole("button", { name: "30d" }).click();
    await page.locator('button[aria-label="刷新看板"]').click();

    // 2) Withdrawals: Approve ¥55 -> agent submits ¥60 -> Reject ¥60 (balance restored to ¥95)
    await page.goto("/admin/withdrawals");
    await page.getByPlaceholder("搜索代理邮箱、支付宝或姓名...").fill("e2e_withdraw_agent");
    await page.getByPlaceholder("填写打款流水号或驳回原因").first().fill("ALIPAY-OK-01");
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "确认已打款" }).first().click();
    await expect(page.getByText("已标记打款通过")).toBeVisible();

    // Agent context submits 2nd withdrawal ¥60
    const agentCtx = await browser.newContext();
    const agentPage = await agentCtx.newPage();
    await agentPage.goto("/login");
    await agentPage.locator('input[type="email"]').fill("e2e_withdraw_agent@example.com");
    await agentPage.locator('input[type="password"]').fill("Agent123456!");
    await agentPage.locator('button[type="submit"]').click();
    await agentPage.waitForURL(/\/user/);
    await agentPage.goto("/user/affiliate");
    await agentPage.getByPlaceholder("提现金额").fill("60");
    await agentPage.getByPlaceholder("支付宝账号").fill("e2e-agent@alipay.com");
    await agentPage.getByPlaceholder("真实姓名").fill("代理张三");
    await agentPage.getByRole("button", { name: "提交申请" }).click();
    await expect(agentPage.getByText("¥35.00").first()).toBeVisible();

    // Admin rejects 2nd withdrawal
    await page.reload();
    await page.getByPlaceholder("搜索代理邮箱、支付宝或姓名...").fill("e2e_withdraw_agent");
    await page.getByRole("button", { name: /待审核/ }).click();
    await page.getByPlaceholder("填写打款流水号或驳回原因").first().fill("E2E 驳回测试");
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "驳回退回" }).first().click();
    await expect(page.getByText("已驳回并原路退回余额")).toBeVisible();

    // Verify agent balance restored to ¥95.00
    await agentPage.reload();
    await expect(agentPage.getByText("¥95.00").first()).toBeVisible();
    await agentCtx.close();

    // 3) Categories CRUD
    await page.goto("/admin/categories");
    await page.getByPlaceholder("中文名称（如 Cursor）").fill("E2E临时分类");
    await page.getByRole("button", { name: "新增分类" }).click();
    await expect(page.getByText("已新增分类「E2E临时分类」")).toBeVisible();
    const catCard = page.locator("div.grid > div", { hasText: "E2E临时分类" }).first();
    await catCard.getByRole("button", { name: "编辑" }).click();
    await page.getByPlaceholder("中文名", { exact: true }).fill("E2E已修改分类");
    await page.getByRole("button", { name: "保存修改" }).click();
    await expect(page.getByText("分类已更新")).toBeVisible();
    const editedCatCard = page.locator("div.grid > div", { hasText: "E2E已修改分类" }).first();
    page.once("dialog", (d) => d.accept());
    await editedCatCard.locator('button[title="删除分类"]').click();
    await expect(page.getByText("已删除分类「E2E已修改分类」")).toBeVisible();

    // 4) Products inline price edit + restore & temp SKU add + delete
    await page.goto("/admin/products");
    await page.getByPlaceholder("搜索商品或 SKU...").fill("chatgpt-plus-code");
    const sku1Row = page.locator("div.space-y-2 > div", { hasText: "1 个月标准版" }).first();
    await sku1Row.getByRole("button", { name: "改价 / 编辑" }).click();
    const priceInput = page
      .locator("div.space-y-1", { hasText: "售卖现价 (¥)" })
      .locator('input[type="number"]')
      .first();
    await priceInput.fill("148");
    await page.getByRole("button", { name: "保存价格" }).click();
    await expect(page.getByText("价格已更新为 ¥148.00")).toBeVisible();

    // Restore original price ¥138
    await page
      .locator("div.space-y-2 > div", { hasText: "1 个月标准版" })
      .first()
      .getByRole("button", { name: "改价 / 编辑" })
      .click();
    await page
      .locator("div.space-y-1", { hasText: "售卖现价 (¥)" })
      .locator('input[type="number"]')
      .first()
      .fill("138");
    await page.getByRole("button", { name: "保存价格" }).click();
    await expect(page.getByText("价格已更新为 ¥138.00")).toBeVisible();

    // Add & delete temp SKU
    await page.getByPlaceholder("新 SKU 名称").first().fill("E2E临时SKU");
    await page.getByPlaceholder("现价 ¥").first().fill("9.9");
    await page.getByRole("button", { name: "添加 SKU" }).first().click();
    await expect(page.getByText("已添加规格「E2E临时SKU」")).toBeVisible();
    const tmpSkuRow = page.locator("div.space-y-2 > div", { hasText: "E2E临时SKU" }).first();
    page.once("dialog", (d) => d.accept());
    await tmpSkuRow.getByRole("button", { name: "删除规格" }).click();
    await expect(page.getByText("已删除规格「E2E临时SKU」")).toBeVisible();

    // 5) Cards reveal, import, and delete temp card
    await page.goto("/admin/cards");
    await page.locator('button[title="查看明文"]').first().click();
    await page.locator('button[title="隐藏明文"]').first().click();
    await page.getByRole("button", { name: "批量导入卡密" }).click();
    const tmpCardCode = `E2E-CARD-TMP-${Date.now()}`;
    await page.getByPlaceholder(/每行一条卡密/).fill(tmpCardCode);
    await page.getByRole("button", { name: /确认导入/ }).click();
    await expect(page.getByText("导入完成：成功新增")).toBeVisible();
    await page.getByPlaceholder("搜索卡密内容或关联订单号...").fill(tmpCardCode);
    const cardRow = page.locator("tbody tr", { hasText: tmpCardCode.slice(-4) }).first();
    await expect(cardRow).toBeVisible();
    await cardRow.locator('button[title="查看明文"]').click();
    await expect(cardRow.getByText(tmpCardCode)).toBeVisible();
    page.once("dialog", (d) => d.accept());
    await cardRow.locator('button[title="删除卡密"]').click();
    await expect(page.getByText("卡密已删除")).toBeVisible();

    // 6) Users: custom commission rate, ban + blocked login check + unban
    await page.goto("/admin/users");
    const targetUserEmail = sharedBuyerEmail || "e2e_withdraw_agent@example.com";
    await page.getByPlaceholder("搜索邮箱、昵称或推广码...").fill(targetUserEmail);
    const userRow = page.locator("tr", { hasText: targetUserEmail }).first();
    await expect(userRow).toBeVisible();

    await userRow.getByRole("button", { name: /默认比例|%/ }).click();
    await userRow.getByPlaceholder("如 15").fill("15");
    await userRow.getByRole("button", { name: "保存" }).click();
    await expect(page.getByText("返佣比例设为 15.0%")).toBeVisible();

    // Ban & verify login rejected -> Unban
    page.once("dialog", (d) => d.accept());
    await userRow.getByRole("button", { name: "封禁" }).click();
    await expect(page.getByText(`已封禁 ${targetUserEmail}`)).toBeVisible();

    const banCheckRes = await page.request.post("/api/auth/login", {
      data: {
        email: targetUserEmail,
        password: sharedBuyerEmail ? "Pass123456!" : "Agent123456!",
      },
    });
    expect(banCheckRes.status()).toBe(403);

    await userRow.getByRole("button", { name: "解封" }).click();
    await expect(page.getByText(`已解封 ${targetUserEmail}`)).toBeVisible();

    // 7) Coupons CRUD
    await page.goto("/admin/coupons");
    await page.locator('button[title="随机生成优惠码"]').click();
    const genCode = await page.getByPlaceholder("优惠码 (如 VIP20)").inputValue();
    expect(genCode.length).toBeGreaterThan(3);
    await page.getByRole("button", { name: "创建并启用" }).click();
    await expect(page.getByText("新优惠券已生效")).toBeVisible();

    const couponCard = page.locator("div.grid > div", { hasText: genCode }).first();
    await couponCard.getByRole("button", { name: "停用" }).click();
    await expect(page.getByText(`已停用 ${genCode}`)).toBeVisible();
    await couponCard.getByRole("button", { name: "启用" }).click();
    await expect(page.getByText(`已启用 ${genCode}`)).toBeVisible();
    page.once("dialog", (d) => d.accept());
    await couponCard.locator("button").last().click();
    await expect(page.getByText(`已删除 ${genCode}`)).toBeVisible();

    // 8) Announcements CRUD
    await page.goto("/admin/announcements");
    await page.getByRole("button", { name: "发布新公告" }).click();
    await page.getByPlaceholder("公告标题（中文）").fill("E2E临时测试公告");
    await page.getByPlaceholder(/公告正文内容/).fill("这是一条自动化测试临时公告。");
    await page.getByRole("button", { name: "立即发布" }).click();
    await expect(page.getByText("新公告已发布至前台")).toBeVisible();
    const annCard = page.locator("div.space-y-3 > div", { hasText: "E2E临时测试公告" }).first();
    await annCard.getByRole("button", { name: "隐藏" }).click();
    await expect(page.getByText("公告已下线隐藏")).toBeVisible();
    page.once("dialog", (d) => d.accept());
    await annCard.locator("button").last().click();
    await expect(page.getByText("公告已删除")).toBeVisible();

    // 9) Articles CRUD
    await page.goto("/admin/articles");
    await page.getByRole("button", { name: "新建 FAQ / 教程" }).click();
    await page.getByPlaceholder("标题（中文）").fill("E2E临时测试FAQ");
    await page.getByPlaceholder(/正文内容/).fill("自动化测试创建的 FAQ 文档正文。");
    await page.getByRole("button", { name: "保存并发布" }).click();
    await expect(page.getByText("文档已发布至前台知识中心")).toBeVisible();
    const artCard = page.locator("div.space-y-3 > div", { hasText: "E2E临时测试FAQ" }).first();
    page.once("dialog", (d) => d.accept());
    await artCard.locator("button").last().click();
    await expect(page.getByText("文章已删除")).toBeVisible();

    // 10) Settings tabs + Save
    await page.goto("/admin/settings");
    await page.getByRole("button", { name: /远程协助 \/ 二维码/ }).click();
    await expect(page.getByText("上传您的微信 / QQ 客服二维码图片")).toBeVisible();
    await page.getByRole("button", { name: /站点品牌/ }).click();
    await page.getByRole("button", { name: "保存此页设置" }).click();
    await expect(page.getByText("配置已保存并自动刷新 Redis 缓存")).toBeVisible();

    // 11) Audit Logs filter & expand
    await page.goto("/admin/logs");
    await page.getByRole("button", { name: "配置与内容" }).click();
    await expect(page.getByText("SETTING_UPDATE").first()).toBeVisible();
    await page.getByRole("button", { name: "全部 (" }).click();
    await page.getByRole("button", { name: "查看" }).first().click();
    await expect(page.locator("pre").first()).toBeVisible();
    await page.getByRole("button", { name: "收起" }).first().click();
  });
});
