import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import mariadb from "mariadb";

interface TableCommentSpec {
  /** PascalCase name matching initial Prisma migration SQL */
  canonicalName: string;
  tableComment: string;
  columns: Record<string, string>;
}

const TABLE_COMMENTS: Record<string, TableCommentSpec> = {
  _prisma_migrations: {
    canonicalName: "_prisma_migrations",
    tableComment: "Prisma 数据库迁移历史记录表（框架内部维护，请勿手动修改）",
    columns: {
      id: "迁移记录唯一 ID（UUID）",
      checksum: "迁移 SQL 文件 SHA-256 校验和",
      finished_at: "迁移执行完成时间",
      migration_name: "迁移目录名称（时间戳+描述）",
      logs: "迁移执行日志或错误信息",
      rolled_back_at: "迁移回滚时间（未回滚为 NULL）",
      started_at: "迁移开始执行时间",
      applied_steps_count: "已应用的 SQL 步骤计数",
    },
  },
  user: {
    canonicalName: "User",
    tableComment: "用户与推广代理表（注册会员、客服、超级管理员及返佣余额）",
    columns: {
      id: "用户唯一 ID（cuid）",
      email: "登录邮箱（唯一，全站账号标识）",
      passwordHash: "bcrypt 加盐加密后的登录密码哈希",
      nickname: "用户展示昵称（显示在导航栏与工单界面）",
      role: "账号角色（USER 普通会员 / STAFF 客服员工 / ADMIN 超级管理员）",
      status: "账号状态（ACTIVE 正常 / BANNED 封禁）",
      emailVerified: "邮箱是否已通过验证码验证（0 未验证 / 1 已验证）",
      affCode: "用户专属推广邀请码（唯一，用于 ?aff= 归因）",
      referrerId: "推荐人/上级代理用户 ID（关联 User.id）",
      customCommissionRate: "代理专属自定义返佣比例（如 0.1500 表示 15%，为空则走系统默认）",
      commissionBalance: "当前可提现佣金余额（元）",
      createdAt: "账号注册创建时间",
      updatedAt: "账号资料最后更新时间",
    },
  },
  session: {
    canonicalName: "Session",
    tableComment: "用户登录会话表（存储登录态 Token 哈希与过期时间）",
    columns: {
      id: "会话记录唯一 ID",
      tokenHash: "登录凭证 Cookie 的 SHA-256 哈希值（唯一）",
      userId: "所属用户 ID（关联 User.id）",
      expiresAt: "会话过期失效时间",
      createdAt: "会话登录创建时间",
    },
  },
  emailcode: {
    canonicalName: "EmailCode",
    tableComment: "邮箱验证码记录表（注册账号与找回密码验证码哈希）",
    columns: {
      id: "验证码记录唯一 ID",
      email: "接收验证码的邮箱地址",
      codeHash: "6 位邮箱验证码的加盐 SHA-256 哈希",
      purpose: "验证码用途（REGISTER 注册 / RESET_PASSWORD 找回密码）",
      expiresAt: "验证码过期失效时间",
      usedAt: "验证码核销使用时间（未使用为 NULL）",
      createdAt: "验证码发送创建时间",
    },
  },
  category: {
    canonicalName: "Category",
    tableComment: "商品分类表（前台导航与商品归属分类，中英双语）",
    columns: {
      id: "商品分类唯一 ID",
      name: "分类中文名称",
      nameEn: "分类英文名称",
      icon: "分类图标标识或链接",
      sort: "排序权重（数值越小越靠前）",
      createdAt: "分类创建时间",
      updatedAt: "分类更新时间",
    },
  },
  product: {
    canonicalName: "Product",
    tableComment: "商品主表（AI 会员、拼车席位、官方代充、New-API 算力等商品定义）",
    columns: {
      id: "商品唯一 ID",
      categoryId: "所属分类 ID（关联 Category.id）",
      slug: "商品 URL 唯一标识（如 chatgpt-plus-code）",
      name: "商品中文名称",
      nameEn: "商品英文名称",
      brand: "所属 AI 品牌分组（如 openai / anthropic / proxy / other）",
      description: "商品中文详情描述",
      descriptionEn: "商品英文详情描述",
      tutorial: "商品使用与兑换教程（Markdown 文本）",
      deliveryType: "发货履约类型（CARD 卡密 / MANUAL 代充 / SHARED 拼车 / NEWAPI 额度）",
      commissionRate: "商品专属返佣比例（为空则使用代理专属比例或系统默认比例）",
      formFields: "下单自定义表单字段定义（JSON 数组，供代充等模式采集账号信息）",
      supplierKey: "上游供应商对接标识（如 newapi / manual）",
      supplierConfig: "上游供应商接口配置参数（JSON）",
      requireLogin: "是否强制要求登录后才能下单（0 允许游客 / 1 需登录）",
      status: "商品上下架状态（ACTIVE 上架中 / INACTIVE 已下架）",
      sort: "排序权重（数值越小越靠前）",
      createdAt: "商品创建时间",
      updatedAt: "商品最后更新时间",
    },
  },
  sku: {
    canonicalName: "Sku",
    tableComment: "商品规格价格表（各时长/面额规格、售价、划线价、购买限额）",
    columns: {
      id: "商品规格 SKU 唯一 ID",
      productId: "所属商品 ID（关联 Product.id）",
      name: "规格中文名称（如 1 个月标准版）",
      nameEn: "规格英文名称",
      price: "当前实际销售单价（元）",
      originalPrice: "划线原价（元，用于促销对比展示）",
      durationDays: "有效天数（主要供 SHARED 拼车席位与订阅型商品计算到期日）",
      newapiQuota: "New-API 自动发放额度数值（1 美元对应 500000 额度等）",
      minQty: "单笔订单最小购买数量",
      maxQty: "单笔订单最大购买数量",
      status: "规格启用状态（ACTIVE 在售 / INACTIVE 停售）",
      sort: "规格排序权重（数值越小越靠前）",
      createdAt: "规格创建时间",
      updatedAt: "规格最后更新时间",
    },
  },
  cardkey: {
    canonicalName: "CardKey",
    tableComment: "卡密库存池表（自动发卡模式的兑换码/密钥库存与锁定售出状态）",
    columns: {
      id: "卡密库存唯一 ID",
      skuId: "所属规格 SKU ID（关联 Sku.id）",
      content: "卡密兑换码或密钥明文内容",
      status: "卡密库存状态（AVAILABLE 可售 / LOCKED 待支付锁定中 / SOLD 已售出）",
      orderId: "关联占用的订单 ID（关联 Order.id）",
      lockedUntil: "下单锁定释放截止时间（超时未付款由 Worker 自动解锁）",
      soldAt: "支付成功正式售出时间",
      createdAt: "卡密入库时间",
    },
  },
  sharedaccount: {
    canonicalName: "SharedAccount",
    tableComment: "共享账号母号池表（ChatGPT Team 等拼车母号账密与最大席位数）",
    columns: {
      id: "共享母号唯一 ID",
      productId: "所属拼车商品 ID（关联 Product.id）",
      username: "共享母号登录账号/邮箱",
      password: "共享母号当前登录密码（管理员一键换密后自动同步前台）",
      extraInfo: "共享号补充使用说明（如团队空间名称、2FA 说明）",
      maxSeats: "该母号允许分配的最大拼车席位数",
      expiresAt: "母号订阅总体到期时间",
      status: "母号池启用状态（ACTIVE 启用分配 / INACTIVE 停用）",
      reminderSent: "母号即将到期告警通知是否已发送（0 未发送 / 1 已发送）",
      createdAt: "母号录入创建时间",
      updatedAt: "母号信息（含同步改密）最后更新时间",
    },
  },
  sharedseat: {
    canonicalName: "SharedSeat",
    tableComment: "共享拼车席位分配表（用户购买的拼车子席位、有效期与到期提醒状态）",
    columns: {
      id: "拼车子席位唯一 ID",
      accountId: "所属共享母号 ID（关联 SharedAccount.id）",
      orderId: "来源订单 ID（关联 Order.id）",
      userId: "席位归属会员 ID（游客下单可为 NULL）",
      startAt: "席位开始生效时间",
      endAt: "席位到期失效时间（续费时自动延长）",
      status: "席位状态（PENDING 待激活 / ACTIVE 生效中 / EXPIRED 已过期 / RELEASED 已释放回收）",
      remindedAt: "到期续费提醒通知发送时间",
      createdAt: "席位分配创建时间",
      updatedAt: "席位最后更新时间",
    },
  },
  order: {
    canonicalName: "Order",
    tableComment: "交易订单主表（会员/游客下单、履约发货内容、代充表单、代理归属与状态）",
    columns: {
      id: "订单内部唯一 ID（cuid）",
      orderNo: "对外展示与查单用订单号（唯一，如时间戳+随机数）",
      userId: "下单会员 ID（游客免登录下单时为 NULL）",
      guestEmail: "游客查单与接收发货邮件的联系邮箱",
      queryPasswordHash: "游客查单密码哈希（选填，用于保护匿名订单详情）",
      skuId: "购买的规格 SKU ID（关联 Sku.id）",
      productSnapshot: "下单时刻商品与规格快照 JSON（防止改名改价影响历史订单）",
      deliveryType: "订单履约发货模式（CARD / MANUAL / SHARED / NEWAPI）",
      quantity: "购买数量",
      unitPrice: "下单时商品单价（元）",
      discountAmount: "优惠券抵扣金额（元）",
      totalAmount: "订单实付总金额（元）",
      couponId: "使用的优惠券 ID（关联 Coupon.id）",
      payChannel: "支付渠道标识（如 mock / alipay / wxpay）",
      status: "订单状态（PENDING 待支付 / PAID 已支付待发货 / PROCESSING 履约中 / COMPLETED 已完成 / FAILED 失败 / REFUNDED 已退款 / CANCELLED 已取消 / EXPIRED 已超时关闭）",
      needsAttention: "是否异常需人工介入处理（如 New-API 出码失败标记为 1）",
      formData: "买家提交的代充账号或表单参数 JSON",
      deliveryContent: "已发放的卡密或系统发货凭证内容",
      receipt: "管理员/客服完成人工代充后填写的执行回执或备注",
      agentId: "推广返佣归属代理用户 ID（关联 User.id）",
      renewSeatId: "若为席位续费单，关联的原拼车席位 SharedSeat.id",
      supplierOrderId: "上游供应商侧外部订单号",
      supplierStatus: "上游供应商实时履约状态标识",
      retryCount: "自动履约失败后的重试次数",
      expiresAt: "未支付订单自动超时关闭截止时间",
      paidAt: "买家实际付款完成时间",
      completedAt: "订单完成发货履约时间",
      ip: "下单客户端来源 IP 地址",
      adminNote: "后台管理员/客服内部备注（如退款原因）",
      createdAt: "订单创建时间",
      updatedAt: "订单最后更新时间",
    },
  },
  payment: {
    canonicalName: "Payment",
    tableComment: "支付流水记录表（订单关联的支付渠道回调流水号与实付金额）",
    columns: {
      id: "支付流水记录唯一 ID",
      orderId: "关联订单 ID（关联 Order.id）",
      channel: "支付通道标识（如 mock / alipay / wxpay）",
      tradeNo: "第三方支付平台或模拟支付唯一流水号（防重复回调）",
      amount: "本笔回调实收金额（元）",
      status: "支付流水状态（如 SUCCESS / FAILED）",
      raw: "支付渠道回调原始报文 JSON",
      createdAt: "支付回调入账时间",
    },
  },
  commission: {
    canonicalName: "Commission",
    tableComment: "推广返佣明细表（每笔推广订单产生的佣金、冻结期与解冻/冲正状态）",
    columns: {
      id: "返佣记录唯一 ID",
      agentId: "获得佣金的代理用户 ID（关联 User.id）",
      orderId: "产生本笔佣金的订单 ID（唯一，每单至多一条返佣）",
      rate: "本笔订单最终生效的返佣比例",
      amount: "本笔应得佣金金额（元）",
      status: "佣金状态（FROZEN 冻结观察中 / AVAILABLE 已解冻入账 / CANCELLED 已退款冲正）",
      unfreezeAt: "佣金预计自动解冻时间（由后台 Worker 到点解冻）",
      createdAt: "佣金记录创建时间",
      updatedAt: "佣金状态最后更新时间",
    },
  },
  commissionlog: {
    canonicalName: "CommissionLog",
    tableComment: "佣金余额变动流水表（佣金解冻入账、提现扣减、驳回退回等账变记录）",
    columns: {
      id: "佣金流水唯一 ID",
      userId: "代理用户 ID（关联 User.id）",
      change: "余额变动金额（元，正数为入账，负数为扣款）",
      balanceAfter: "本次变动后的可用佣金余额快照（元）",
      type: "账变类型（如 UNFREEZE 佣金解冻 / WITHDRAW 提现冻结 / WITHDRAW_REJECT 提现驳回退回 / REFUND_CLAWBACK 订单退款冲正 / ADMIN_ADJUST 后台调账）",
      refId: "关联业务单据 ID（如 Commission.id / Withdrawal.id / Order.id）",
      createdAt: "账变流水发生时间",
    },
  },
  withdrawal: {
    canonicalName: "Withdrawal",
    tableComment: "佣金提现申请表（推广代理支付宝提现申请与后台打款/驳回审核记录）",
    columns: {
      id: "提现申请唯一 ID",
      userId: "发起提现的代理用户 ID（关联 User.id）",
      amount: "申请提现金额（元）",
      alipayAccount: "收款支付宝账号（手机号或邮箱）",
      realName: "收款支付宝账户实名姓名",
      status: "提现审核状态（PENDING 待审核 / PAID 已打款完成 / REJECTED 已驳回并退回余额）",
      adminNote: "审核备注或打款回执单号/驳回理由",
      processedById: "审核处理该笔提现的管理员 ID（关联 User.id）",
      processedAt: "提现审核处理完成时间",
      createdAt: "提现申请提交时间",
      updatedAt: "提现记录最后更新时间",
    },
  },
  coupon: {
    canonicalName: "Coupon",
    tableComment: "优惠券配置表（折扣券/满减券代码、门槛金额、可用次数与商品范围）",
    columns: {
      id: "优惠券唯一 ID",
      code: "优惠码字符串（唯一，如 WELCOME10）",
      type: "优惠类型（PERCENT 折扣券 / FIXED 固定减免券）",
      value: "优惠数值（PERCENT 传折扣如 10 表示 10% OFF / FIXED 传直减金额元）",
      minAmount: "最低订单满减门槛金额（元，0 表示无门槛）",
      maxUses: "全站总可用次数上限（为空表示不限总次数）",
      usedCount: "累计已核销使用次数",
      perUserLimit: "单个用户/邮箱限领使用次数",
      productIds: "限定适用商品 ID 列表 JSON（为空表示全店通用）",
      startsAt: "优惠券生效开始时间（为空表示立即生效）",
      endsAt: "优惠券过期结束时间（为空表示长期有效）",
      status: "优惠券启用状态（ACTIVE 启用 / INACTIVE 停用）",
      createdAt: "优惠券创建时间",
      updatedAt: "优惠券最后更新时间",
    },
  },
  ticket: {
    canonicalName: "Ticket",
    tableComment: "售后工单主表（会员或游客提交的售后/远程协助工单与处理状态）",
    columns: {
      id: "售后工单唯一 ID",
      userId: "提交工单的会员 ID（游客工单为 NULL）",
      orderId: "关联售后订单 ID（可为空）",
      guestEmail: "游客工单联系与通知邮箱",
      subject: "工单问题主题/标题",
      status: "工单处理状态（OPEN 待受理 / REPLIED 已回复处理中 / CLOSED 已结单关闭）",
      createdAt: "工单提交创建时间",
      updatedAt: "工单最后回复更新时间",
    },
  },
  ticketmessage: {
    canonicalName: "TicketMessage",
    tableComment: "售后工单对话消息表（工单内用户、客服、管理员往来回复内容）",
    columns: {
      id: "工单消息唯一 ID",
      ticketId: "所属售后工单 ID（关联 Ticket.id）",
      authorType: "发送人身份类型（USER 买家 / STAFF 客服 / ADMIN 管理员）",
      authorId: "发送人用户 ID（游客本人回复时为 NULL）",
      content: "消息正文内容",
      createdAt: "消息发送时间",
    },
  },
  announcement: {
    canonicalName: "Announcement",
    tableComment: "系统公告表（前台公告中心展示的置顶通知、上新与维护动态）",
    columns: {
      id: "系统公告唯一 ID",
      title: "公告中文标题",
      titleEn: "公告英文标题",
      content: "公告中文正文内容（支持 Markdown）",
      contentEn: "公告英文正文内容",
      pinned: "是否置顶推荐展示（0 普通 / 1 置顶）",
      published: "是否在前台公开发布展示（0 草稿隐藏 / 1 已发布）",
      createdAt: "公告发布创建时间",
      updatedAt: "公告最后修改时间",
    },
  },
  article: {
    canonicalName: "Article",
    tableComment: "帮助中心文章表（常见问题 FAQ 与环境接入完整教程，中英双语）",
    columns: {
      id: "文章唯一 ID",
      type: "文章栏目分类（FAQ 常见问题 / TUTORIAL 接入教程）",
      title: "文章中文标题",
      titleEn: "文章英文标题",
      content: "文章中文正文内容（支持 Markdown）",
      contentEn: "文章英文正文内容",
      sort: "排序权重（数值越小越靠前）",
      published: "是否公开展示（0 隐藏 / 1 已发布）",
      createdAt: "文章创建时间",
      updatedAt: "文章最后更新时间",
    },
  },
  setting: {
    canonicalName: "Setting",
    tableComment: "系统全局配置表（键值 JSON 存储站点信息、SMTP 邮件、模拟支付、New-API、返佣规则等）",
    columns: {
      id: "配置项唯一 ID",
      key: "系统配置键名（唯一，如 site / smtp / mockPay / newapi / telegram / wechatWork / affiliate / security）",
      value: "配置内容 JSON 对象（含站点名、SMTP 发信、返佣及开关配置）",
      updatedAt: "配置最后保存时间",
    },
  },
  adminlog: {
    canonicalName: "AdminLog",
    tableComment: "后台操作审计日志表（管理员与客服关键后台操作记录与来源 IP）",
    columns: {
      id: "审计日志唯一 ID",
      userId: "执行后台操作的管理员/客服用户 ID（关联 User.id）",
      action: "操作动作编码（如 ORDER_FULFILL / SETTINGS_UPDATE / SEAT_ROTATE）",
      target: "操作目标对象标识（如订单号、用户 ID 或配置 key）",
      detail: "操作变更详情 JSON",
      ip: "操作发起人的客户端 IP 地址",
      createdAt: "操作日志记录时间",
    },
  },
  upstreamstore: {
    canonicalName: "UpstreamStore",
    tableComment: "上游货源店铺配置表（用于无货源多店智能比价、自动扣余额进货）",
    columns: {
      id: "上游店铺唯一 ID（cuid）",
      name: "上游店铺名称（如：小A发卡网、B站货源分站）",
      adapterType: "协议适配器类型（rainbow 彩虹发卡 / acgfaka 异次元发卡 / generic_json 通用JSON / sandbox 本地演练沙盒）",
      baseUrl: "上游店铺基础网址（如 https://shop-a.example.com）",
      merchantId: "在该上游店铺的商户 ID / 账号 ID",
      apiKey: "在该上游店铺的 API 对接密钥或 Token",
      extraConfig: "协议扩展配置 JSON（自定义路径、沙盒模拟报价等）",
      cachedBalance: "最近同步的上游账户预存余额（元）",
      balanceUpdatedAt: "上游余额最后同步时间",
      lowBalanceThreshold: "余额不足预警阈值（元，低于此值推送提醒）",
      status: "店铺启用状态（ACTIVE 启用比价 / INACTIVE 暂停接入）",
      priority: "价格完全相同时的优先级（数值越小越优先）",
      createdAt: "创建时间",
      updatedAt: "最后更新时间",
    },
  },
  skusuppliermap: {
    canonicalName: "SkuSupplierMap",
    tableComment: "SKU 多店铺货源比价映射表（绑定本地 SKU 与各上游店铺商品，并设定最高成本红线）",
    columns: {
      id: "映射规则唯一 ID",
      skuId: "本地商品规格 SKU ID（关联 Sku.id）",
      storeId: "关联的上游店铺 ID（关联 UpstreamStore.id）",
      remoteProductId: "上游店铺对应的商品 ID",
      remoteSkuId: "上游店铺可选的规格 SKU ID",
      maxUnitCost: "允许自动下单的最高进货单价红线（元，防上游涨价倒挂熔断）",
      fallbackCost: "静态兜底成本参考价（元，当上游实时查价接口无单价返回时使用）",
      cachedPrice: "最近一次探测到的上游实时单价（元）",
      cachedStock: "最近一次探测到的上游剩余库存",
      quoteUpdatedAt: "行情报价最后探测时间",
      preferLocalStock: "是否优先消耗本地卡密库存（true 本地有卡先发本地，缺货再调上游；false 直接走上游比价）",
      status: "映射启用状态（ACTIVE 参与比价 / INACTIVE 暂停）",
      createdAt: "创建时间",
      updatedAt: "最后更新时间",
    },
  },
  upstreamorderlog: {
    canonicalName: "UpstreamOrderLog",
    tableComment: "上游自动比价进货履约日志表（记录每次比价选店、故障切换、实付进货成本与单笔净利润）",
    columns: {
      id: "进货日志唯一 ID",
      orderId: "本地订单 ID（关联 Order.id）",
      storeId: "尝试采购的上游店铺 ID（关联 UpstreamStore.id）",
      mappingId: "命中的映射规则 ID（关联 SkuSupplierMap.id）",
      remoteOrderNo: "上游店铺生成的外部订单号",
      quantity: "采购数量",
      unitCost: "本次实际进货单价（元）",
      totalCost: "本次实际进货总成本（元）",
      saleAmount: "本地订单实收金额（元）",
      profit: "本单毛利金额（元，实收减进货总成本）",
      status: "执行结果状态（SUCCESS 成功出卡 / FAILED 失败并切下一家 / SKIPPED 触发熔断或余额不足跳过）",
      errorMessage: "失败或跳过原因详情",
      rawResponse: "上游接口返回原始报文 JSON",
      createdAt: "日志记录时间",
    },
  },
};

function escapeSqlString(input: string): string {
  return input.replace(/\\/g, "\\\\").replace(/'/g, "''");
}

function stripTrailingComma(line: string): string {
  return line.endsWith(",") ? line.slice(0, -1) : line;
}

function stripExistingCommentClause(def: string): string {
  return def.replace(/\s+COMMENT\s+'(?:''|\\'|[^'])*'$/i, "");
}

function stripAllCommentsFromCreateTable(ddl: string): string {
  return ddl
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (trimmed.startsWith("`")) {
        const hadComma = trimmed.endsWith(",");
        const base = stripExistingCommentClause(stripTrailingComma(trimmed)).replace(
          /\bCHARACTER SET utf8mb4\s+COLLATE utf8mb4_unicode_ci\b/gi,
          "COLLATE utf8mb4_unicode_ci"
        );
        return `  ${base}${hadComma ? "," : ""}`;
      }
      if (trimmed.startsWith(") ENGINE=")) {
        return line.replace(/\s+COMMENT='(?:''|\\'|[^'])*'/gi, "");
      }
      return line;
    })
    .join("\n");
}

function parseCreateTableColumns(ddl: string): Map<string, string> {
  const cols = new Map<string, string>();
  for (const rawLine of ddl.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed.startsWith("`")) continue;
    const withoutComma = stripTrailingComma(trimmed);
    const match = withoutComma.match(/^`([^`]+)`\s+(.+)$/);
    if (!match) {
      throw new Error(`Unable to parse column definition line: ${rawLine}`);
    }
    const [, colName, colDefWithComment] = match;
    const canonicalDef = stripExistingCommentClause(colDefWithComment);
    cols.set(colName, canonicalDef);
  }
  return cols;
}

function buildAlterTableSql(
  tableIdentifier: string,
  colDefs: Map<string, string>,
  spec: TableCommentSpec
): string {
  for (const liveCol of colDefs.keys()) {
    if (!(liveCol in spec.columns)) {
      throw new Error(
        `Missing Chinese comment for column ${tableIdentifier}.${liveCol}`
      );
    }
  }

  const clauses: string[] = [];
  for (const [colName, colDef] of colDefs.entries()) {
    const comment = spec.columns[colName];
    clauses.push(
      `    MODIFY COLUMN \`${colName}\` ${colDef} COMMENT '${escapeSqlString(comment)}'`
    );
  }
  clauses.push(`    COMMENT = '${escapeSqlString(spec.tableComment)}'`);
  return `ALTER TABLE \`${tableIdentifier}\`\n${clauses.join(",\n")};`;
}

async function main() {
  const args = process.argv.slice(2);
  const emitIdx = args.indexOf("--emit-migration");
  const emitPath = emitIdx !== -1 ? args[emitIdx + 1] : null;
  if (emitIdx !== -1 && !emitPath) {
    throw new Error("--emit-migration requires an output file path");
  }

  const rawUrl = process.env.DATABASE_URL;
  if (!rawUrl) {
    throw new Error("DATABASE_URL is not configured");
  }
  const url = new URL(rawUrl);
  const conn = await mariadb.createConnection({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.replace(/^\//, ""),
  });

  try {
    const liveTables = (await conn.query(
      "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() ORDER BY TABLE_NAME"
    )) as Array<{ TABLE_NAME: string }>;

    for (const row of liveTables) {
      const lower = row.TABLE_NAME.toLowerCase();
      if (!(lower in TABLE_COMMENTS)) {
        throw new Error(`Missing Chinese comment definition for table "${row.TABLE_NAME}"`);
      }
    }

    if (emitPath) {
      const sqlStatements: string[] = [
        "-- 为全部 21 张业务数据表及所有字段补充完整中文注释",
      ];

      for (const [lowerKey, spec] of Object.entries(TABLE_COMMENTS)) {
        if (lowerKey === "_prisma_migrations") continue;
        const liveMatch = liveTables.find(
          (t) => t.TABLE_NAME.toLowerCase() === lowerKey
        );
        if (!liveMatch) {
          throw new Error(`Expected table for model ${spec.canonicalName} not found in database`);
        }
        const ddlRes = (await conn.query(
          `SHOW CREATE TABLE \`${liveMatch.TABLE_NAME}\``
        )) as Array<Record<string, string>>;
        const colDefs = parseCreateTableColumns(ddlRes[0]["Create Table"]);
        sqlStatements.push(
          `-- ${spec.canonicalName}: ${spec.tableComment}\n${buildAlterTableSql(
            spec.canonicalName,
            colDefs,
            spec
          )}`
        );
      }

      const absOut = path.resolve(process.cwd(), emitPath);
      fs.mkdirSync(path.dirname(absOut), { recursive: true });
      fs.writeFileSync(absOut, sqlStatements.join("\n\n") + "\n", "utf8");
      console.log(`Generated migration SQL with ${sqlStatements.length - 1} tables at ${absOut}`);
      return;
    }

    let updatedCount = 0;
    for (const row of liveTables) {
      const liveName = row.TABLE_NAME;
      const spec = TABLE_COMMENTS[liveName.toLowerCase()];

      const ddlBeforeRes = (await conn.query(
        `SHOW CREATE TABLE \`${liveName}\``
      )) as Array<Record<string, string>>;
      const ddlBefore = ddlBeforeRes[0]["Create Table"];
      const colDefs = parseCreateTableColumns(ddlBefore);

      const alterSql = buildAlterTableSql(liveName, colDefs, spec);
      await conn.query(alterSql);
      updatedCount += 1;

      const ddlAfterRes = (await conn.query(
        `SHOW CREATE TABLE \`${liveName}\``
      )) as Array<Record<string, string>>;
      const ddlAfter = ddlAfterRes[0]["Create Table"];

      const strippedBefore = stripAllCommentsFromCreateTable(ddlBefore);
      const strippedAfter = stripAllCommentsFromCreateTable(ddlAfter);
      if (strippedBefore !== strippedAfter) {
        throw new Error(
          `DDL safety mismatch detected on table \`${liveName}\`!\nBefore:\n${strippedBefore}\nAfter:\n${strippedAfter}`
        );
      }
    }

    const emptyTables = (await conn.query(
      "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TRIM(IFNULL(TABLE_COMMENT, '')) = ''"
    )) as Array<{ TABLE_NAME: string }>;
    const emptyCols = (await conn.query(
      "SELECT TABLE_NAME, COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TRIM(IFNULL(COLUMN_COMMENT, '')) = ''"
    )) as Array<{ TABLE_NAME: string; COLUMN_NAME: string }>;

    if (emptyTables.length > 0 || emptyCols.length > 0) {
      throw new Error(
        `Incomplete comment coverage! Empty tables: ${JSON.stringify(
          emptyTables
        )}, Empty columns: ${JSON.stringify(emptyCols)}`
      );
    }

    const stats = (await conn.query(
      "SELECT (SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()) AS tableCount, (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE()) AS colCount"
    )) as Array<{ tableCount: bigint | number; colCount: bigint | number }>;

    console.log(
      `Applied and verified Chinese comments across ${updatedCount} tables (${stats[0].tableCount} tables, ${stats[0].colCount} columns; 0 missing).`
    );
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
