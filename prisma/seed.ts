import "dotenv/config";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { prisma } from "../src/lib/prisma";
import { DEFAULT_SETTINGS, type SettingKey } from "../src/server/settings";

async function main() {
  const isProd = process.env.NODE_ENV === "production";
  const seedDemoStock = process.env.SEED_DEMO_STOCK !== "false";
  const manualSupplierKey = seedDemoStock ? "demo" : "manual";

  const adminEmail = (process.env.ADMIN_EMAIL ?? "admin@example.com").trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD ?? "Admin123456!";
  const passwordHash = await bcrypt.hash(adminPassword, 10);

  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (!existingAdmin) {
    await prisma.user.create({
      data: {
        email: adminEmail,
        passwordHash,
        nickname: "超级管理员",
        role: "ADMIN",
        status: "ACTIVE",
        emailVerified: true,
        affCode: "ADMIN" + crypto.randomBytes(2).toString("hex").toUpperCase(),
      },
    });
    console.info(`Created admin user: ${adminEmail}`);
  } else if (existingAdmin.role !== "ADMIN") {
    await prisma.user.update({
      where: { id: existingAdmin.id },
      data: { role: "ADMIN" },
    });
  }

  // Seed default settings if absent
  for (const key of Object.keys(DEFAULT_SETTINGS) as SettingKey[]) {
    const initialValue =
      isProd && key === "mockPay" ? { enabled: false } : DEFAULT_SETTINGS[key];
    await prisma.setting.upsert({
      where: { key },
      create: { key, value: initialValue as unknown as object },
      update: {},
    });
  }

  const existingProductCount = await prisma.product.count();
  if (seedDemoStock || existingProductCount === 0) {
    // 8 Curated Categories (Codex, Claude, Grok, Gemini, Muse, Residential IP, Overseas SMS, Official API Key)
    const ensureCategory = async (name: string, nameEn: string, icon: string, sort: number) => {
      const existing = await prisma.category.findFirst({ where: { name } });
      if (existing) {
        return prisma.category.update({
          where: { id: existing.id },
          data: { nameEn, icon, sort },
        });
      }
      return prisma.category.create({ data: { name, nameEn, icon, sort } });
    };

  const catCodex = await ensureCategory("Codex", "Codex", "codex", 1);
  const catClaude = await ensureCategory("Claude", "Claude", "claude", 2);
  const catGrok = await ensureCategory("Grok", "Grok", "grok", 3);
  const catGemini = await ensureCategory("Gemini", "Gemini", "gemini", 4);
  const catMuse = await ensureCategory("Muse", "Muse", "muse", 5);
  const catProxy = await ensureCategory("住宅 IP", "Residential IP", "proxy", 6);
  const catSms = await ensureCategory("国外接码", "Overseas SMS", "sms", 7);
  const catApi = await ensureCategory("API 官 Key", "Official API Key", "api", 8);

  // 1. CARD Product: ChatGPT Plus / Codex 兑换码
  const gptProduct = await prisma.product.upsert({
    where: { slug: "chatgpt-plus-code" },
    create: {
      categoryId: catCodex.id,
      slug: "chatgpt-plus-code",
      name: "ChatGPT Plus / Codex 兑换码",
      nameEn: "ChatGPT Plus & Codex Code",
      brand: "openai",
      description:
        "全面解锁 **GPT-6.2 Astra (1.05M 上下文) / GPT-6.2 Sol / OpenAI Codex CLI v0.166+ / ChatGPT Work & Sora**，付款秒发独立兑换码，免费附赠 1 对 1 远程环境搭建。",
      descriptionEn:
        "Unlock **GPT-6.2 Astra (1.05M context), GPT-6.2 Sol, Codex CLI v0.166+, ChatGPT Work & Sora**. Instant automated code with free 1-on-1 setup.",
      tutorial:
        "1. 付款成功后在订单详情页一键复制独立兑换卡密（同步发送至您的接收邮箱）。\n2. 使用洁净海外节点登录您的 OpenAI / ChatGPT 账号，进入官方升级与兑换页面粘贴卡密激活。\n3. 升级完成后，在终端运行 `npm i -g @openai/codex@latest`（需 v0.166+）即可登录调用旗舰 GPT-6.2 Astra 与 Sol 模型。\n4. 若不会配置本地代理、Node 环境或遇到登录风控，直接点击页面「免费 1v1 远程搭环境」扫码预约，工程师 10 分钟帮您装好测通。",
      deliveryType: "CARD",
      sort: 1,
    },
    update: {
      categoryId: catCodex.id,
      name: "ChatGPT Plus / Codex 兑换码",
      nameEn: "ChatGPT Plus & Codex Code",
      brand: "openai",
      description:
        "全面解锁 **GPT-6.2 Astra (1.05M 上下文) / GPT-6.2 Sol / OpenAI Codex CLI v0.166+ / ChatGPT Work & Sora**，付款秒发独立兑换码，免费附赠 1 对 1 远程环境搭建。",
      descriptionEn:
        "Unlock **GPT-6.2 Astra (1.05M context), GPT-6.2 Sol, Codex CLI v0.166+, ChatGPT Work & Sora**. Instant automated code with free 1-on-1 setup.",
      tutorial:
        "1. 付款成功后在订单详情页一键复制独立兑换卡密（同步发送至您的接收邮箱）。\n2. 使用洁净海外节点登录您的 OpenAI / ChatGPT 账号，进入官方升级与兑换页面粘贴卡密激活。\n3. 升级完成后，在终端运行 `npm i -g @openai/codex@latest`（需 v0.166+）即可登录调用旗舰 GPT-6.2 Astra 与 Sol 模型。\n4. 若不会配置本地代理、Node 环境或遇到登录风控，直接点击页面「免费 1v1 远程搭环境」扫码预约，工程师 10 分钟帮您装好测通。",
      sort: 1,
    },
  });

  const gptSkusCount = await prisma.sku.count({ where: { productId: gptProduct.id } });
  if (gptSkusCount === 0) {
    const sku1m = await prisma.sku.create({
      data: {
        productId: gptProduct.id,
        name: "1 个月标准版",
        nameEn: "1 Month Standard",
        price: "138.00",
        originalPrice: "158.00",
        minQty: 1,
        maxQty: 10,
        sort: 1,
      },
    });
    const sku3m = await prisma.sku.create({
      data: {
        productId: gptProduct.id,
        name: "3 个月季度版",
        nameEn: "3 Months Pro Pack",
        price: "388.00",
        originalPrice: "450.00",
        minQty: 1,
        maxQty: 5,
        sort: 2,
      },
    });

    if (seedDemoStock) {
      await prisma.cardKey.createMany({
        data: Array.from({ length: 10 }, (_, idx) => ({
          skuId: sku1m.id,
          content: `GPT-1M-DEMO-${String(idx + 1).padStart(4, "0")}-XXXX`,
          status: "AVAILABLE" as const,
        })),
      });
      await prisma.cardKey.createMany({
        data: Array.from({ length: 10 }, (_, idx) => ({
          skuId: sku3m.id,
          content: `GPT-3M-DEMO-${String(idx + 1).padStart(4, "0")}-YYYY`,
          status: "AVAILABLE" as const,
        })),
      });
    }
  }

  // 2. MANUAL Product: Claude Pro 代充
  const claudeProduct = await prisma.product.upsert({
    where: { slug: "claude-pro-topup" },
    create: {
      categoryId: catClaude.id,
      slug: "claude-pro-topup",
      name: "Claude Pro 官方代充",
      nameEn: "Claude Pro Official Top-Up",
      brand: "claude",
      description:
        "畅享 **Claude Code CLI / Claude Opus 5.5 & Sonnet 5.5** 旗舰编程与深度推理能力，官方正版渠道极速代充，免费赠送 1 对 1 远程环境调试。",
      descriptionEn:
        "Full access to **Claude Code CLI, Claude Opus 5.5 & Sonnet 5.5**. Official fast activation with free 1-on-1 setup.",
      tutorial:
        "1. 下单时在右侧表单准确填写您已注册的 Claude 账号邮箱（若开启两步验证请在备注栏说明）。\n2. 付款后系统立即自动派单至官方正版渠道处理，通常 5-15 分钟内完成开通并发送官方订阅回执至您的邮箱。\n3. 开通后在终端安装 `@anthropic-ai/claude-code` 即可登录畅用 Claude Code CLI 与 Sonnet 5.5 / Opus 5.5。\n4. 不会配代理或终端登录报错？点击「免费 1v1 远程搭环境」扫码预约，工程师免费帮您全程装通。",
      deliveryType: "MANUAL",
      supplierKey: manualSupplierKey,
      supplierConfig: { receiptTemplate: "Claude Pro 月卡已成功代充开通" },
      formFields: [
        {
          key: "accountEmail",
          label: "账号邮箱",
          labelEn: "Account Email",
          type: "email",
          required: true,
        },
        {
          key: "note",
          label: "备注",
          labelEn: "Notes",
          type: "text",
          required: false,
        },
      ],
      sort: 2,
    },
    update: {
      categoryId: catClaude.id,
      brand: "claude",
      description:
        "畅享 **Claude Code CLI / Claude Opus 5.5 & Sonnet 5.5** 旗舰编程与深度推理能力，官方正版渠道极速代充，免费赠送 1 对 1 远程环境调试。",
      descriptionEn:
        "Full access to **Claude Code CLI, Claude Opus 5.5 & Sonnet 5.5**. Official fast activation with free 1-on-1 setup.",
      tutorial:
        "1. 下单时在右侧表单准确填写您已注册的 Claude 账号邮箱（若开启两步验证请在备注栏说明）。\n2. 付款后系统立即自动派单至官方正版渠道处理，通常 5-15 分钟内完成开通并发送官方订阅回执至您的邮箱。\n3. 开通后在终端安装 `@anthropic-ai/claude-code` 即可登录畅用 Claude Code CLI 与 Sonnet 5.5 / Opus 5.5。\n4. 不会配代理或终端登录报错？点击「免费 1v1 远程搭环境」扫码预约，工程师免费帮您全程装通。",
      sort: 2,
      ...(!seedDemoStock ? { supplierKey: "manual" } : {}),
    },
  });

  const claudeSkusCount = await prisma.sku.count({ where: { productId: claudeProduct.id } });
  if (claudeSkusCount === 0) {
    await prisma.sku.create({
      data: {
        productId: claudeProduct.id,
        name: "Claude Pro 1 个月代充",
        nameEn: "Claude Pro 1 Month",
        price: "155.00",
        originalPrice: "178.00",
        minQty: 1,
        maxQty: 5,
        sort: 1,
      },
    });
  }

  // 3. SHARED Product: ChatGPT Team 拼车
  const teamProduct = await prisma.product.upsert({
    where: { slug: "chatgpt-team-shared" },
    create: {
      categoryId: catCodex.id,
      slug: "chatgpt-team-shared",
      name: "ChatGPT Team 拼车席位",
      nameEn: "ChatGPT Team Shared Seat",
      brand: "openai",
      description:
        "高性价比团队拼车方案，支持 **GPT-6.2 Astra / Sol 与 ChatGPT Work / Codex**，自动分配独立席位与实时账密，支持到期前一键原座续费。",
      descriptionEn:
        "Cost-effective Team workspace seat supporting **GPT-6.2 Astra / Sol & Codex**. Live credentials & seamless renewal.",
      tutorial:
        "1. 付款成功后立即在订单详情页或「个人中心 → 我的座位」查看分配的 Team 工作区账号与实时密码。\n2. 建议使用独立浏览器 Profile 或无痕模式登录，避免与个人免费号 Cookie 冲突。\n3. 管理员定期轮换密码时，前台订单页与我的座位会毫秒级同步最新密码，切勿手动修改密码或绑定个人手机。\n4. 到期前 3 天系统会自动发邮件提醒续费；如需配置 Codex 环境可随时扫码免费预约远程协助。",
      deliveryType: "SHARED",
      sort: 3,
    },
    update: {
      categoryId: catCodex.id,
      brand: "openai",
      description:
        "高性价比团队拼车方案，支持 **GPT-6.2 Astra / Sol 与 ChatGPT Work / Codex**，自动分配独立席位与实时账密，支持到期前一键原座续费。",
      descriptionEn:
        "Cost-effective Team workspace seat supporting **GPT-6.2 Astra / Sol & Codex**. Live credentials & seamless renewal.",
      tutorial:
        "1. 付款成功后立即在订单详情页或「个人中心 → 我的座位」查看分配的 Team 工作区账号与实时密码。\n2. 建议使用独立浏览器 Profile 或无痕模式登录，避免与个人免费号 Cookie 冲突。\n3. 管理员定期轮换密码时，前台订单页与我的座位会毫秒级同步最新密码，切勿手动修改密码或绑定个人手机。\n4. 到期前 3 天系统会自动发邮件提醒续费；如需配置 Codex 环境可随时扫码免费预约远程协助。",
      sort: 3,
    },
  });

  const teamSkusCount = await prisma.sku.count({ where: { productId: teamProduct.id } });
  if (teamSkusCount === 0) {
    await prisma.sku.create({
      data: {
        productId: teamProduct.id,
        name: "30 天拼车席位",
        nameEn: "30 Days Shared Seat",
        price: "49.00",
        originalPrice: "68.00",
        durationDays: 30,
        minQty: 1,
        maxQty: 1,
        sort: 1,
      },
    });
  }

  const sharedAccountCount = await prisma.sharedAccount.count({
    where: { productId: teamProduct.id },
  });
  if (seedDemoStock && sharedAccountCount === 0) {
    const expiry = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);
    await prisma.sharedAccount.createMany({
      data: [
        {
          productId: teamProduct.id,
          username: "team-pool-01@aihub.demo",
          password: "DemoPass#01(UpdateInAdmin)",
          extraInfo: "请勿修改账号密码或绑定个人手机号",
          maxSeats: 5,
          expiresAt: expiry,
          status: "ACTIVE",
        },
        {
          productId: teamProduct.id,
          username: "team-pool-02@aihub.demo",
          password: "DemoPass#02(UpdateInAdmin)",
          extraInfo: "请勿修改账号密码或绑定个人手机号",
          maxSeats: 5,
          expiresAt: expiry,
          status: "ACTIVE",
        },
      ],
    });
  }

  // 4. NEWAPI Product: API 额度 $10
  const apiProduct = await prisma.product.upsert({
    where: { slug: "api-credit-10" },
    create: {
      categoryId: catApi.id,
      slug: "api-credit-10",
      name: "API 聚合中转额度 $10",
      nameEn: "API Relay Credit $10",
      brand: "api",
      description:
        "一站式调用 **GPT-6.2 Astra / Sol、Claude 5.5 Opus/Sonnet、Gemini 4 与 Grok 4.7** 全系旗舰模型，付款后实时生成 New-API 兑换码，额度永不过期。",
      descriptionEn:
        "Universal relay credit for **GPT-6.2 Astra/Sol, Claude 5.5, Gemini 4 & Grok 4.7**. Real-time redemption code.",
      tutorial:
        "1. 付款成功后页面瞬间生成专属 New-API 兑换码并同步发送邮件备份。\n2. 登录中转站控制台 → 左侧菜单「钱包」→ 粘贴兑换码点击兑换，美元额度秒到账。\n3. 前往「令牌管理」新建一个 `sk-` 密钥，复制填入 Claude Code CLI、Codex CLI、Cursor 或 Cline 即可。\n4. 不会写入环境变量或报错 403/超时？扫码联系技术好友免费 1 对 1 远程帮您配置测通。",
      deliveryType: "NEWAPI",
      sort: 10,
    },
    update: {
      categoryId: catApi.id,
      name: "API 聚合中转额度 $10",
      nameEn: "API Relay Credit $10",
      brand: "api",
      description:
        "一站式调用 **GPT-6.2 Astra / Sol、Claude 5.5 Opus/Sonnet、Gemini 4 与 Grok 4.7** 全系旗舰模型，付款后实时生成 New-API 兑换码，额度永不过期。",
      descriptionEn:
        "Universal relay credit for **GPT-6.2 Astra/Sol, Claude 5.5, Gemini 4 & Grok 4.7**. Real-time redemption code.",
      tutorial:
        "1. 付款成功后页面瞬间生成专属 New-API 兑换码并同步发送邮件备份。\n2. 登录中转站控制台 → 左侧菜单「钱包」→ 粘贴兑换码点击兑换，美元额度秒到账。\n3. 前往「令牌管理」新建一个 `sk-` 密钥，复制填入 Claude Code CLI、Codex CLI、Cursor 或 Cline 即可。\n4. 不会写入环境变量或报错 403/超时？扫码联系技术好友免费 1 对 1 远程帮您配置测通。",
      sort: 10,
    },
  });

  const apiSkusCount = await prisma.sku.count({ where: { productId: apiProduct.id } });
  if (apiSkusCount === 0) {
    await prisma.sku.create({
      data: {
        productId: apiProduct.id,
        name: "$10 兑换额度 (500万 Quota)",
        nameEn: "$10 API Credit",
        price: "36.00",
        originalPrice: "72.00",
        newapiQuota: 5000000,
        minQty: 1,
        maxQty: 20,
        sort: 1,
      },
    });
  }

  // 5. Claude Max 5x/20x 官方代充
  const claudeMax = await prisma.product.upsert({
    where: { slug: "claude-max-topup" },
    create: {
      categoryId: catClaude.id,
      slug: "claude-max-topup",
      name: "Claude Max 独享官方代充",
      nameEn: "Claude Max 5x / 20x Official Top-Up",
      brand: "claude",
      description:
        "重度开发者首选，满血解锁 **Claude Code CLI 高频并发与 Opus 5.5 / Sonnet 5.5 超长上下文**，附赠 1 对 1 免费远程配置全套开发环境。",
      descriptionEn:
        "Built for heavy Claude Code & Opus 5.5 workflows. Official channel activation + free 1-on-1 remote setup.",
      tutorial:
        "1. 选择 Claude Max 5x 或 20x 档位并在右侧表单填写您已注册的 Claude 邮箱账号。\n2. 下单支付后由官方正版通道极速开通，完成后系统自动邮件回传官方账单回执。\n3. 建议搭配洁净美国静态住宅 IP 使用，最大限度避免账号风控。\n4. 支持免费 1 对 1 远程配置 Claude Code CLI、MCP 插件与项目工作流。",
      deliveryType: "MANUAL",
      supplierKey: manualSupplierKey,
      supplierConfig: { receiptTemplate: "Claude Max 独享会员已成功开通" },
      formFields: [
        {
          key: "accountEmail",
          label: "Claude 账号邮箱",
          labelEn: "Claude Account Email",
          type: "email",
          required: true,
        },
      ],
      sort: 4,
    },
    update: {
      categoryId: catClaude.id,
      brand: "claude",
      description:
        "重度开发者首选，满血解锁 **Claude Code CLI 高频并发与 Opus 5.5 / Sonnet 5.5 超长上下文**，附赠 1 对 1 免费远程配置全套开发环境。",
      descriptionEn:
        "Built for heavy Claude Code & Opus 5.5 workflows. Official channel activation + free 1-on-1 remote setup.",
      tutorial:
        "1. 选择 Claude Max 5x 或 20x 档位并在右侧表单填写您已注册的 Claude 邮箱账号。\n2. 下单支付后由官方正版通道极速开通，完成后系统自动邮件回传官方账单回执。\n3. 建议搭配洁净美国静态住宅 IP 使用，最大限度避免账号风控。\n4. 支持免费 1 对 1 远程配置 Claude Code CLI、MCP 插件与项目工作流。",
      sort: 4,
      ...(!seedDemoStock ? { supplierKey: "manual" } : {}),
    },
  });
  if ((await prisma.sku.count({ where: { productId: claudeMax.id } })) === 0) {
    await prisma.sku.createMany({
      data: [
        {
          productId: claudeMax.id,
          name: "Claude Max 5x 月卡",
          nameEn: "Claude Max 5x (1 Month)",
          price: "748.00",
          originalPrice: "820.00",
          minQty: 1,
          maxQty: 3,
          sort: 1,
        },
        {
          productId: claudeMax.id,
          name: "Claude Max 20x 月卡",
          nameEn: "Claude Max 20x (1 Month)",
          price: "1468.00",
          originalPrice: "1599.00",
          minQty: 1,
          maxQty: 2,
          sort: 2,
        },
      ],
    });
  }

  // 6. SuperGrok 官方代充
  const grokProduct = await prisma.product.upsert({
    where: { slug: "supergrok-pro" },
    create: {
      categoryId: catGrok.id,
      slug: "supergrok-pro",
      name: "SuperGrok / Grok 4.7 官方代充",
      nameEn: "SuperGrok & Grok 4.7 Subscription",
      brand: "grok",
      description:
        "满血解锁 **xAI Grok 4.7 深度思考、DeepSearch 实时全网情报检索与高速编码代理**，官方正规开通，送免费远程直连调优。",
      descriptionEn:
        "Unlock **xAI Grok 4.7 Think, DeepSearch & real-time X stream** via official activation with free remote setup.",
      tutorial:
        "1. 在右侧表单填写您的 xAI / X 绑定邮箱，完成下单支付。\n2. 客服经由官方渠道为您代充开通 SuperGrok 权限并回传激活凭证。\n3. 开通后登录 grok.com 或 X 客户端即可满血使用 Grok 4.7 与 DeepSearch。\n4. 不会配置稳定海外环境可点击「免费远程搭环境」扫码预约。",
      deliveryType: "MANUAL",
      supplierKey: manualSupplierKey,
      supplierConfig: { receiptTemplate: "SuperGrok (Grok 4.7) 月度会员已代充生效" },
      formFields: [
        {
          key: "accountEmail",
          label: "xAI / X 绑定邮箱",
          labelEn: "xAI / X Account Email",
          type: "email",
          required: true,
        },
      ],
      sort: 5,
    },
    update: {
      categoryId: catGrok.id,
      name: "SuperGrok / Grok 4.7 官方代充",
      nameEn: "SuperGrok & Grok 4.7 Subscription",
      brand: "grok",
      description:
        "满血解锁 **xAI Grok 4.7 深度思考、DeepSearch 实时全网情报检索与高速编码代理**，官方正规开通，送免费远程直连调优。",
      descriptionEn:
        "Unlock **xAI Grok 4.7 Think, DeepSearch & real-time X stream** via official activation with free remote setup.",
      tutorial:
        "1. 在右侧表单填写您的 xAI / X 绑定邮箱，完成下单支付。\n2. 客服经由官方渠道为您代充开通 SuperGrok 权限并回传激活凭证。\n3. 开通后登录 grok.com 或 X 客户端即可满血使用 Grok 4.7 与 DeepSearch。\n4. 不会配置稳定海外环境可点击「免费远程搭环境」扫码预约。",
      sort: 5,
      ...(!seedDemoStock ? { supplierKey: "manual" } : {}),
    },
  });
  if ((await prisma.sku.count({ where: { productId: grokProduct.id } })) === 0) {
    await prisma.sku.create({
      data: {
        productId: grokProduct.id,
        name: "SuperGrok 1 个月官方版",
        nameEn: "SuperGrok 1 Month",
        price: "198.00",
        originalPrice: "238.00",
        minQty: 1,
        maxQty: 5,
        sort: 1,
      },
    });
  }

  // 7. Google AI Pro / Gemini 4 独享成品号
  const geminiProduct = await prisma.product.upsert({
    where: { slug: "gemini-advanced-pro" },
    create: {
      categoryId: catGemini.id,
      slug: "gemini-advanced-pro",
      name: "Google AI Pro / Gemini 4 会员",
      nameEn: "Google AI Pro & Gemini 4 Account",
      brand: "gemini",
      description:
        "畅享 **Gemini 4 / Gemini 3.1 Pro 超大上下文、Veo 视频生成、Gemini CLI 与 2TB Google One 云盘**，付款秒发独享成品号，免费远程调通。",
      descriptionEn:
        "Full **Gemini 4 & 3.1 Pro massive context, Veo video & 2TB Google One**. Instant private account delivery.",
      tutorial:
        "1. 付款成功后在订单详情页获取独享 Google 账号、密码与辅助验证邮箱。\n2. 推荐使用洁净海外节点首次登录 gemini.google.com，验证进入 Gemini 4 / 3.1 Pro。\n3. 登录后建议第一时间修改密码并绑定自己的备用邮箱或 Authenticator 验证器。\n4. 如需在本地配置 Gemini CLI / Antigravity / AI Studio，可扫码预约免费 1 对 1 远程安装。",
      deliveryType: "CARD",
      sort: 6,
    },
    update: {
      categoryId: catGemini.id,
      name: "Google AI Pro / Gemini 4 会员",
      nameEn: "Google AI Pro & Gemini 4 Account",
      brand: "gemini",
      description:
        "畅享 **Gemini 4 / Gemini 3.1 Pro 超大上下文、Veo 视频生成、Gemini CLI 与 2TB Google One 云盘**，付款秒发独享成品号，免费远程调通。",
      descriptionEn:
        "Full **Gemini 4 & 3.1 Pro massive context, Veo video & 2TB Google One**. Instant private account delivery.",
      tutorial:
        "1. 付款成功后在订单详情页获取独享 Google 账号、密码与辅助验证邮箱。\n2. 推荐使用洁净海外节点首次登录 gemini.google.com，验证进入 Gemini 4 / 3.1 Pro。\n3. 登录后建议第一时间修改密码并绑定自己的备用邮箱或 Authenticator 验证器。\n4. 如需在本地配置 Gemini CLI / Antigravity / AI Studio，可扫码预约免费 1 对 1 远程安装。",
      sort: 6,
    },
  });
  if ((await prisma.sku.count({ where: { productId: geminiProduct.id } })) === 0) {
    const gemSku = await prisma.sku.create({
      data: {
        productId: geminiProduct.id,
        name: "Gemini Pro 独享成品号（1个月）",
        nameEn: "Gemini Pro Private Account (1M)",
        price: "88.00",
        originalPrice: "128.00",
        minQty: 1,
        maxQty: 5,
        sort: 1,
      },
    });
    if (seedDemoStock) {
      await prisma.cardKey.createMany({
        data: Array.from({ length: 10 }, (_, idx) => ({
          skuId: gemSku.id,
          content: `GEMINI-PRO-DEMO-${String(idx + 1).padStart(3, "0")}@example.com----Pass#${1000 + idx}`,
          status: "AVAILABLE" as const,
        })),
      });
    }
  }

  // 8. Muse Pro AI 创作会员
  const museProduct = await prisma.product.upsert({
    where: { slug: "muse-pro-vip" },
    create: {
      categoryId: catMuse.id,
      slug: "muse-pro-vip",
      name: "Muse Pro AI 创作会员",
      nameEn: "Muse Pro Creative Membership",
      brand: "muse",
      description:
        "专为视觉与灵感创作者打造的 **Muse Pro 高阶会员**，解锁无限画板、高清无水印导出与优先算力通道，秒发激活码。",
      descriptionEn:
        "Unlock **Muse Pro unlimited canvas, HD exports & priority compute**. Instant activation code.",
      tutorial: "付款后自动发放激活卡密，登录 Muse 官网兑换页粘贴即刻升级 Pro。",
      deliveryType: "CARD",
      sort: 7,
    },
    update: { categoryId: catMuse.id, brand: "muse", sort: 7 },
  });
  if ((await prisma.sku.count({ where: { productId: museProduct.id } })) === 0) {
    const museSku = await prisma.sku.create({
      data: {
        productId: museProduct.id,
        name: "Muse Pro 月度会员激活码",
        nameEn: "Muse Pro Monthly Code",
        price: "68.00",
        originalPrice: "98.00",
        minQty: 1,
        maxQty: 10,
        sort: 1,
      },
    });
    if (seedDemoStock) {
      await prisma.cardKey.createMany({
        data: Array.from({ length: 10 }, (_, idx) => ({
          skuId: museSku.id,
          content: `MUSE-PRO-1M-${String(idx + 1).padStart(4, "0")}-VIP`,
          status: "AVAILABLE" as const,
        })),
      });
    }
  }

  // 9. 美国原生静态住宅 IP（独享防封）
  const proxyProduct = await prisma.product.upsert({
    where: { slug: "us-residential-ip" },
    create: {
      categoryId: catProxy.id,
      slug: "us-residential-ip",
      name: "美国独享原生静态住宅 IP",
      nameEn: "Dedicated US Static Residential IP",
      brand: "proxy",
      description:
        "纯净 **ISP 双原生家宽住宅 IP**，低欺诈值高纯净度，专为 Claude / OpenAI / TikTok 养号与防降智防封设计，支持 SOCKS5 / HTTP。",
      descriptionEn:
        "Clean **ISP static residential IP** with ultra-low fraud score for Claude, OpenAI & global workflows (SOCKS5/HTTP).",
      tutorial: "付款秒发 IP:端口:账号:密码，不会配置客户端代理可联系客服免费远程配好。",
      deliveryType: "CARD",
      sort: 8,
    },
    update: { categoryId: catProxy.id, brand: "proxy", sort: 8 },
  });
  if ((await prisma.sku.count({ where: { productId: proxyProduct.id } })) === 0) {
    const ip1m = await prisma.sku.create({
      data: {
        productId: proxyProduct.id,
        name: "美国原生静态家宽 · 30 天独享",
        nameEn: "US Static Residential IP · 30 Days",
        price: "38.00",
        originalPrice: "55.00",
        minQty: 1,
        maxQty: 10,
        sort: 1,
      },
    });
    const ip3m = await prisma.sku.create({
      data: {
        productId: proxyProduct.id,
        name: "美国原生静态家宽 · 90 天独享",
        nameEn: "US Static Residential IP · 90 Days",
        price: "99.00",
        originalPrice: "148.00",
        minQty: 1,
        maxQty: 10,
        sort: 2,
      },
    });
    if (seedDemoStock) {
      await prisma.cardKey.createMany({
        data: [
          ...Array.from({ length: 10 }, (_, idx) => ({
            skuId: ip1m.id,
            content: `socks5://us-isp-${idx + 1}.demo.net:1080:user${idx + 1}:PassIP#${idx + 1}`,
            status: "AVAILABLE" as const,
          })),
          ...Array.from({ length: 10 }, (_, idx) => ({
            skuId: ip3m.id,
            content: `socks5://us-isp-90d-${idx + 1}.demo.net:1080:vip${idx + 1}:PassIP90#${idx + 1}`,
            status: "AVAILABLE" as const,
          })),
        ],
      });
    }
  }

  // 10. 国外接码（实体卡验证）
  const smsProduct = await prisma.product.upsert({
    where: { slug: "overseas-sms-verify" },
    create: {
      categoryId: catSms.id,
      slug: "overseas-sms-verify",
      name: "国外实体卡接码 / 独享验证号",
      nameEn: "Overseas Real-SIM SMS Verification",
      brand: "sms",
      description:
        "海外真机实体 SIM 卡接码，高通过率支持 **OpenAI / Claude / Google / X / Telegram** 账号注册与二步验证，秒发自助接码凭证。",
      descriptionEn:
        "Real overseas SIM SMS verification for **OpenAI, Claude, Google, X & Telegram** with instant self-serve access.",
      tutorial: "付款后自动发放接码提取码与链接，支持美/英/加/日多国号码实时收码。",
      deliveryType: "CARD",
      sort: 9,
    },
    update: { categoryId: catSms.id, brand: "sms", sort: 9 },
  });
  if ((await prisma.sku.count({ where: { productId: smsProduct.id } })) === 0) {
    const smsOnce = await prisma.sku.create({
      data: {
        productId: smsProduct.id,
        name: "美/英实体卡单次接码（全平台）",
        nameEn: "Single Real-SIM Verification (US/UK)",
        price: "12.00",
        originalPrice: "18.00",
        minQty: 1,
        maxQty: 20,
        sort: 1,
      },
    });
    const smsMonth = await prisma.sku.create({
      data: {
        productId: smsProduct.id,
        name: "美国实体卡独享月租号（无限收码）",
        nameEn: "Dedicated US SIM Rental (30 Days)",
        price: "58.00",
        originalPrice: "78.00",
        minQty: 1,
        maxQty: 5,
        sort: 2,
      },
    });
    if (seedDemoStock) {
      await prisma.cardKey.createMany({
        data: [
          ...Array.from({ length: 20 }, (_, idx) => ({
            skuId: smsOnce.id,
            content: `SMS-TOKEN-ONCE-${String(idx + 1).padStart(4, "0")}-US`,
            status: "AVAILABLE" as const,
          })),
          ...Array.from({ length: 10 }, (_, idx) => ({
            skuId: smsMonth.id,
            content: `SMS-RENTAL-30D-${String(idx + 1).padStart(4, "0")}-US`,
            status: "AVAILABLE" as const,
          })),
        ],
      });
    }
  }

  // 11. OpenAI / Claude 官方直连 API 官 Key
  const officialKeyProduct = await prisma.product.upsert({
    where: { slug: "official-api-key" },
    create: {
      categoryId: catApi.id,
      slug: "official-api-key",
      name: "OpenAI / Claude 官方直连 API Key",
      nameEn: "Official OpenAI & Anthropic API Key",
      brand: "api",
      description:
        "原厂直连 **Tier 3+ 独立官 Key**，直通 `gpt-6.2-astra`、`gpt-6.2-sol` 与 `Claude 5.5`，零中转延迟不降智、支持高并发与 Batch 接口，秒发密钥送免费远程配置。",
      descriptionEn:
        "Direct **Tier 3+ official API keys** for `gpt-6.2-astra` & `Claude 5.5` with zero relay hop and full rate limits.",
      tutorial:
        "1. 付款后在订单详情页秒获官方独立 `sk-` 密钥（支持随时查看额度与消费明细）。\n2. 将密钥写入 `OPENAI_API_KEY` 或 `ANTHROPIC_API_KEY`，直接指向原厂官方端点无需任何中转。\n3. 全面支持 Codex CLI (`gpt-6.2-astra`)、Claude Code CLI、Cursor、OpenWebUI 及生产环境后端调用。\n4. 不会在本地写入永久环境变量或调通代理？点击「免费远程搭环境」由工程师 1 对 1 协助完成。",
      deliveryType: "CARD",
      sort: 11,
    },
    update: {
      categoryId: catApi.id,
      brand: "api",
      description:
        "原厂直连 **Tier 3+ 独立官 Key**，直通 `gpt-6.2-astra`、`gpt-6.2-sol` 与 `Claude 5.5`，零中转延迟不降智、支持高并发与 Batch 接口，秒发密钥送免费远程配置。",
      descriptionEn:
        "Direct **Tier 3+ official API keys** for `gpt-6.2-astra` & `Claude 5.5` with zero relay hop and full rate limits.",
      tutorial:
        "1. 付款后在订单详情页秒获官方独立 `sk-` 密钥（支持随时查看额度与消费明细）。\n2. 将密钥写入 `OPENAI_API_KEY` 或 `ANTHROPIC_API_KEY`，直接指向原厂官方端点无需任何中转。\n3. 全面支持 Codex CLI (`gpt-6.2-astra`)、Claude Code CLI、Cursor、OpenWebUI 及生产环境后端调用。\n4. 不会在本地写入永久环境变量或调通代理？点击「免费远程搭环境」由工程师 1 对 1 协助完成。",
      sort: 11,
    },
  });
  if ((await prisma.sku.count({ where: { productId: officialKeyProduct.id } })) === 0) {
    const key20 = await prisma.sku.create({
      data: {
        productId: officialKeyProduct.id,
        name: "官方直连 Key · 含 $20 余额",
        nameEn: "Official API Key · $20 Credit",
        price: "98.00",
        originalPrice: "145.00",
        minQty: 1,
        maxQty: 10,
        sort: 1,
      },
    });
    const key50 = await prisma.sku.create({
      data: {
        productId: officialKeyProduct.id,
        name: "Tier 3+ 官 Key · 含 $50 余额",
        nameEn: "Tier 3+ Official Key · $50 Credit",
        price: "238.00",
        originalPrice: "360.00",
        minQty: 1,
        maxQty: 5,
        sort: 2,
      },
    });
    if (seedDemoStock) {
      await prisma.cardKey.createMany({
        data: [
          ...Array.from({ length: 10 }, (_, idx) => ({
            skuId: key20.id,
            content: `sk-official-20-demo-${String(idx + 1).padStart(4, "0")}-xxxx`,
            status: "AVAILABLE" as const,
          })),
          ...Array.from({ length: 10 }, (_, idx) => ({
            skuId: key50.id,
            content: `sk-official-tier3-50-demo-${String(idx + 1).padStart(4, "0")}-yyyy`,
            status: "AVAILABLE" as const,
          })),
        ],
      });
    }
  }

  // Clean up legacy generic categories if empty
    for (const legacyName of ["AI 会员", "API 额度"]) {
      const legacyCat = await prisma.category.findFirst({
        where: { name: legacyName },
        include: { _count: { select: { products: true } } },
      });
      if (legacyCat && legacyCat._count.products === 0) {
        await prisma.category.delete({ where: { id: legacyCat.id } });
      }
    }
  }

  // Coupon WELCOME10
  await prisma.coupon.upsert({
    where: { code: "WELCOME10" },
    create: {
      code: "WELCOME10",
      type: "PERCENT",
      value: "10.00",
      minAmount: "20.00",
      maxUses: 1000,
      perUserLimit: 3,
      status: "ACTIVE",
    },
    update: {},
  });

  // Announcements (4 rich 2026 store announcements, idempotent by title)
  const seedAnnouncements = [
    {
      title: "欢迎来到 瞳瞳 super shop！新用户下单享 9 折优惠码 WELCOME10",
      titleEn: "Welcome to 瞳瞳 super shop! Use code WELCOME10 for 10% off",
      content:
        "全站支持卡密秒发、Claude/Codex 极速代充、Team 拼车自动分配及 API 额度实时生成。注册后即可在个人中心获取专属推广链接赚取 10%+ 永久返佣，满 ¥50 可提现至支付宝。",
      contentEn:
        "Instant card delivery, fast top-up, automated shared seats, and real-time API relay credits. Share your referral link to earn 10%+ commission.",
      pinned: true,
      published: true,
    },
    {
      title: "本店独家上线「购会员免费 1 对 1 远程搭建环境」服务",
      titleEn: "Exclusive Store Perk: Free 1-on-1 Remote AI Environment Setup",
      content:
        "凡在本店购买任意 AI 会员（Codex / Claude / Grok / Gemini / Muse）或 API 官 Key、住宅 IP 的用户，下单后点击顶部「免费搭环境」扫码添加技术好友，工程师通过 ToDesk / 向日葵 / 腾讯会议全程桌面可视，10 分钟免费帮您配置好 CLI、IDE 与代理环境，真正到手即用。",
      contentEn:
        "Every customer gets free 1-on-1 remote setup via ToDesk, Sunlogin, or Tencent Meeting so your AI environment works out of the box.",
      pinned: true,
      published: true,
    },
    {
      title: "2026.11 全线模型升级：已全面支持 GPT-6.2 Astra / Sol、Claude 5.5 与 Gemini 4",
      titleEn: "Nov 2026 Model Upgrade: GPT-6.2 Astra / Sol, Claude 5.5 & Gemini 4 Ready",
      content:
        "本站 Codex / ChatGPT Plus、API 官 Key 与聚合中转现已全面适配 OpenAI 最新旗舰 GPT-6.2 Astra（1.05M 长上下文）与 GPT-6.2 Sol（Codex CLI 请升级至 v0.166+），同时同步支持 Anthropic Claude Opus 5.5 / Sonnet 5.5、Google Gemini 4 及 xAI Grok 4.7。",
      contentEn:
        "Full support for OpenAI GPT-6.2 Astra (1.05M context) & Sol (Codex CLI v0.166+), Claude Opus/Sonnet 5.5, Gemini 4, and Grok 4.7.",
      pinned: false,
      published: true,
    },
    {
      title: "基建分类全新上线：美国独享原生静态住宅 IP、海外实体卡接码、API 官 Key",
      titleEn: "New Infrastructure Categories: US Static Residential IP, Real-SIM SMS & Official API Keys",
      content:
        "为解决高频 AI 开发者防封防降智与注册验证痛点，商城现已新增「住宅 IP」「国外接码」「API 官 Key」三大独立分类，全部支持付款秒级自动发卡与免登录查单。",
      contentEn:
        "Dedicated US static residential IPs, overseas real-SIM SMS verification, and Tier 3+ official API keys are now live with instant delivery.",
      pinned: false,
      published: true,
    },
  ];

  for (const ann of seedAnnouncements) {
    const exists = await prisma.announcement.findFirst({ where: { title: ann.title } });
    if (!exists) {
      await prisma.announcement.create({ data: ann });
    }
  }

  // 8 FAQs + 3 Tutorials
  const articleCount = await prisma.article.count();
  if (articleCount === 0) {
    await prisma.article.createMany({
      data: [
        {
          type: "FAQ",
          title: "购买 AI 会员真的免费 1 对 1 远程帮我搭建环境吗？",
          titleEn: "Is 1-on-1 remote environment setup really free with my purchase?",
          content:
            "是的，完全免费！凡是在本店购买 Claude Code、OpenAI Codex、ChatGPT Plus / Team 或 API 中转额度的用户，下单后点击顶部「免费搭环境」或订单页扫码按钮添加技术好友，工程师会通过 ToDesk / 向日葵 / 腾讯会议全程桌面可视帮您把节点、CLI 工具、编辑器插件和环境变量全部装好并实测可用。",
          contentEn:
            "Yes, 100% free! Every customer gets 1-on-1 screen-shared installation via ToDesk, Sunlogin, or Tencent Meeting until your AI tool runs smoothly.",
          sort: 1,
          published: true,
        },
        {
          type: "FAQ",
          title: "不注册登录可以购买吗？付款后如何查询卡密与订单？",
          titleEn: "Can I buy without registering? How do I check my order?",
          content:
            "可以。下单时只需填写接收邮箱并设置一个 4-20 位查询密码即可直接支付。付款成功后页面会自动跳转并展示卡密/兑换码，同时发送邮件回执；后续随时可在顶部「订单查询」凭订单号 + 查询密码找回。",
          contentEn:
            "Yes! Enter your email and set a query password at checkout. You can view your delivery anytime via Order Lookup.",
          sort: 2,
          published: true,
        },
        {
          type: "FAQ",
          title: "Claude Code / Codex CLI 买完后本地连不上或报 403 / 超时怎么办？",
          titleEn: "What if Claude Code / Codex CLI shows 403 or network timeout?",
          content:
            "常见原因是本地终端未正确走代理、环境变量未生效（需重开终端）或 Node.js 版本低于 18。您可以直接对照上方「交互式接入工作台」核对命令；如果懒得排查，直接点击「扫码远程」发订单号，工程师 10 分钟内免费远程帮您一键调通。",
          contentEn:
            "Usually caused by terminal proxy rules, stale shell env vars, or Node < 18. Check the Quick-Start Workbench above or book our free 10-minute remote fix.",
          sort: 3,
          published: true,
        },
        {
          type: "FAQ",
          title: "共享账号管理员改密码后，我怎么查看最新密码？",
          titleEn: "How do I see the updated password for a shared seat?",
          content:
            "您在订单详情页与「个人中心 → 我的座位」看到的都是账号池实时数据。当管理员为保障安全定期轮换密码时，前端页面会自动同步最新账密，无需重新下单或找客服催要。",
          contentEn:
            "Order details and My Seats always pull live credentials directly from the shared account pool whenever passwords rotate.",
          sort: 4,
          published: true,
        },
        {
          type: "FAQ",
          title: "官方代充（Claude Pro / Max）需要提供账号密码吗？安全吗？",
          titleEn: "Do managed official top-ups require my password? Are they safe?",
          content:
            "仅代充类商品需要您在下单表单中填写登录邮箱或临时登录方式，且仅用于官方正版渠道付款订阅。充值完成后系统会自动回传官方订阅回执单号，强烈建议您在收到开通通知后立即修改密码或开启两步验证。",
          contentEn:
            "Only managed top-up orders request account info strictly for official billing activation. We deliver an official receipt and recommend rotating credentials right after.",
          sort: 5,
          published: true,
        },
        {
          type: "FAQ",
          title: "API 中转额度（New-API 兑换码）支持哪些模型和客户端？",
          titleEn: "Which models and clients work with New-API relay credits?",
          content:
            "支持 OpenAI (GPT-6.2 Astra / GPT-6.2 Sol)、Anthropic Claude (Opus 5.5 / Sonnet 5.5 / Claude Code CLI)、Google Gemini 4 与 xAI Grok 4.7 全系列模型。全面兼容 Claude Code CLI、Codex CLI (v0.166+)、Cursor、Cline、Roo Code、Cherry Studio 等所有支持自定义 Base URL 的客户端，额度永不过期。",
          contentEn:
            "Supports OpenAI, Anthropic Claude, and Google Gemini models across Claude Code, Codex CLI, Cursor, Cline, Cherry Studio, and any OpenAI/Anthropic-compatible client.",
          sort: 6,
          published: true,
        },
        {
          type: "FAQ",
          title: "推广返佣比例是多少？什么时候可以提现到支付宝？",
          titleEn: "How do affiliate commissions and Alipay withdrawals work?",
          content:
            "注册账号后自动获得专属推广链接（默认 10% 返佣，优质推广员可联系站长调高独立比例）。好友通过链接访问 30 天内注册即永久绑定；订单完成后佣金经历 7 天售后冻结期自动解冻，可提现余额满 ¥50 即可在个人中心申请提现至支付宝。",
          contentEn:
            "Earn 10%+ per referred order with 30-day cookies and permanent binding. Commissions unlock after a 7-day escrow period; withdraw to Alipay starting at ¥50.",
          sort: 7,
          published: true,
        },
        {
          type: "FAQ",
          title: "付款成功但页面没跳转，或者忘记订单号怎么办？",
          titleEn: "Paid successfully but didn't redirect, or forgot order number?",
          content:
            "系统在支付回调成功瞬间会自动向您的下单邮箱发送完整订单号与卡密回执（请留意垃圾箱）。如果仍然找不到，可前往「售后工单」提交您的支付流水截图与下单邮箱，或直接扫码加好友由客服秒查补发。",
          contentEn:
            "Every paid order emails your order ID and receipt immediately. If missing, open a ticket or scan our support QR with your payment screenshot for instant lookup.",
          sort: 8,
          published: true,
        },
        {
          type: "TUTORIAL",
          title: "Claude Code CLI 与 Codex CLI 完整环境变量接入教程",
          titleEn: "Complete Claude Code CLI & Codex CLI Environment Setup Guide",
          content:
            "1. 在本站购买「API 中转额度」付款后秒获专属 New-API 兑换码。\n2. 登录中转控制台 → 钱包 → 粘贴兑换码充值，并在「令牌管理」创建 sk- 开头 API Key。\n3. 安装 Node.js 18+ 后运行 `npm i -g @anthropic-ai/claude-code` 或 `npm i -g @openai/codex`。\n4. 将 `ANTHROPIC_BASE_URL` / `ANTHROPIC_AUTH_TOKEN` 写入 `~/.zshrc`（Mac）或系统环境变量（Windows），重启终端输入 `claude` 即可畅享高速编程体验。\n5. 若配置遇阻，随时前往「免费搭环境」扫码预约 1 对 1 免费远程安装。",
          contentEn:
            "1. Purchase API credit to get an instant New-API redemption code.\n2. Redeem under Wallet and create an sk- API key.\n3. Install Node 18+ and the CLI via npm.\n4. Export your Base URL and Auth Token, then launch `claude` or `codex`.",
          sort: 1,
          published: true,
        },
        {
          type: "TUTORIAL",
          title: "Cursor / Cline / Cherry Studio 一键接入聚合中转 API 教程",
          titleEn: "Connecting Cursor, Cline & Cherry Studio to Relay API",
          content:
            "1. 打开 Cursor Settings → Models（或 VS Code 安装 Cline / Roo Code 插件）。\n2. 选择 OpenAI Compatible / Custom API Provider。\n3. 填入中转站 Base URL（末尾带 `/v1`）以及您的 `sk-` 令牌密钥，勾选 Override OpenAI Base URL。\n4. 手动添加 `gpt-6.2-astra`、`claude-sonnet-5-5`、`claude-opus-5-5`、`gemini-4-pro` 等 2026 最新模型 ID 后点击 Verify 即可开始多模型协作开发。",
          contentEn:
            "1. Open Cursor Settings → Models or Cline settings.\n2. Choose OpenAI Compatible provider and enter your `/v1` Base URL + `sk-` key.\n3. Enable custom model IDs and click Verify to start coding.",
          sort: 2,
          published: true,
        },
        {
          type: "TUTORIAL",
          title: "ChatGPT Team 共享席位登录规范与防掉线最佳实践",
          titleEn: "ChatGPT Team Shared Seat Login & Stability Best Practices",
          content:
            "1. 下单成功后在订单详情页或「我的座位」复制当前分配的账号与实时密码。\n2. 建议在独立浏览器 Profile 或无痕窗口中登录，避免与个人免费账号 Cookie 冲突。\n3. 切勿在共享席位中修改账号密码、绑定个人手机或发起退订操作；到期前 3 天系统会自动发邮件提醒，支持一键原座位续费保留历史记录。",
          contentEn:
            "1. Copy your live credentials from Order Details or My Seats.\n2. Sign in using a dedicated browser profile to avoid cookie conflicts.\n3. Never alter account passwords or 2FA; renew seamlessly 3 days before expiry.",
          sort: 3,
          published: true,
        },
      ],
    });
  }

  console.info("Seed completed successfully.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
