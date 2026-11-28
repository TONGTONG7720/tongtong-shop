-- 为全部 21 张业务数据表及所有字段补充完整中文注释

-- User: 用户与推广代理表（注册会员、客服、超级管理员及返佣余额）
ALTER TABLE `User`
    MODIFY COLUMN `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '用户唯一 ID（cuid）',
    MODIFY COLUMN `email` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '登录邮箱（唯一，全站账号标识）',
    MODIFY COLUMN `passwordHash` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'bcrypt 加盐加密后的登录密码哈希',
    MODIFY COLUMN `nickname` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '用户展示昵称（显示在导航栏与工单界面）',
    MODIFY COLUMN `role` enum('USER','STAFF','ADMIN') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'USER' COMMENT '账号角色（USER 普通会员 / STAFF 客服员工 / ADMIN 超级管理员）',
    MODIFY COLUMN `status` enum('ACTIVE','BANNED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVE' COMMENT '账号状态（ACTIVE 正常 / BANNED 封禁）',
    MODIFY COLUMN `emailVerified` tinyint(1) NOT NULL DEFAULT '0' COMMENT '邮箱是否已通过验证码验证（0 未验证 / 1 已验证）',
    MODIFY COLUMN `affCode` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '用户专属推广邀请码（唯一，用于 ?aff= 归因）',
    MODIFY COLUMN `referrerId` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '推荐人/上级代理用户 ID（关联 User.id）',
    MODIFY COLUMN `customCommissionRate` decimal(5,4) DEFAULT NULL COMMENT '代理专属自定义返佣比例（如 0.1500 表示 15%，为空则走系统默认）',
    MODIFY COLUMN `commissionBalance` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT '当前可提现佣金余额（元）',
    MODIFY COLUMN `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '账号注册创建时间',
    MODIFY COLUMN `updatedAt` datetime(3) NOT NULL COMMENT '账号资料最后更新时间',
    COMMENT = '用户与推广代理表（注册会员、客服、超级管理员及返佣余额）';

-- Session: 用户登录会话表（存储登录态 Token 哈希与过期时间）
ALTER TABLE `Session`
    MODIFY COLUMN `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '会话记录唯一 ID',
    MODIFY COLUMN `tokenHash` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '登录凭证 Cookie 的 SHA-256 哈希值（唯一）',
    MODIFY COLUMN `userId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '所属用户 ID（关联 User.id）',
    MODIFY COLUMN `expiresAt` datetime(3) NOT NULL COMMENT '会话过期失效时间',
    MODIFY COLUMN `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '会话登录创建时间',
    COMMENT = '用户登录会话表（存储登录态 Token 哈希与过期时间）';

-- EmailCode: 邮箱验证码记录表（注册账号与找回密码验证码哈希）
ALTER TABLE `EmailCode`
    MODIFY COLUMN `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '验证码记录唯一 ID',
    MODIFY COLUMN `email` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '接收验证码的邮箱地址',
    MODIFY COLUMN `codeHash` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '6 位邮箱验证码的加盐 SHA-256 哈希',
    MODIFY COLUMN `purpose` enum('REGISTER','RESET_PASSWORD') COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '验证码用途（REGISTER 注册 / RESET_PASSWORD 找回密码）',
    MODIFY COLUMN `expiresAt` datetime(3) NOT NULL COMMENT '验证码过期失效时间',
    MODIFY COLUMN `usedAt` datetime(3) DEFAULT NULL COMMENT '验证码核销使用时间（未使用为 NULL）',
    MODIFY COLUMN `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '验证码发送创建时间',
    COMMENT = '邮箱验证码记录表（注册账号与找回密码验证码哈希）';

-- Category: 商品分类表（前台导航与商品归属分类，中英双语）
ALTER TABLE `Category`
    MODIFY COLUMN `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '商品分类唯一 ID',
    MODIFY COLUMN `name` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '分类中文名称',
    MODIFY COLUMN `nameEn` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '分类英文名称',
    MODIFY COLUMN `icon` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '分类图标标识或链接',
    MODIFY COLUMN `sort` int NOT NULL DEFAULT '0' COMMENT '排序权重（数值越小越靠前）',
    MODIFY COLUMN `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '分类创建时间',
    MODIFY COLUMN `updatedAt` datetime(3) NOT NULL COMMENT '分类更新时间',
    COMMENT = '商品分类表（前台导航与商品归属分类，中英双语）';

-- Product: 商品主表（AI 会员、拼车席位、官方代充、New-API 算力等商品定义）
ALTER TABLE `Product`
    MODIFY COLUMN `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '商品唯一 ID',
    MODIFY COLUMN `categoryId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '所属分类 ID（关联 Category.id）',
    MODIFY COLUMN `slug` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '商品 URL 唯一标识（如 chatgpt-plus-code）',
    MODIFY COLUMN `name` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '商品中文名称',
    MODIFY COLUMN `nameEn` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '商品英文名称',
    MODIFY COLUMN `brand` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'other' COMMENT '所属 AI 品牌分组（如 openai / anthropic / proxy / other）',
    MODIFY COLUMN `description` text COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '商品中文详情描述',
    MODIFY COLUMN `descriptionEn` text COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '商品英文详情描述',
    MODIFY COLUMN `tutorial` text COLLATE utf8mb4_unicode_ci COMMENT '商品使用与兑换教程（Markdown 文本）',
    MODIFY COLUMN `deliveryType` enum('CARD','MANUAL','SHARED','NEWAPI') COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '发货履约类型（CARD 卡密 / MANUAL 代充 / SHARED 拼车 / NEWAPI 额度）',
    MODIFY COLUMN `commissionRate` decimal(5,4) DEFAULT NULL COMMENT '商品专属返佣比例（为空则使用代理专属比例或系统默认比例）',
    MODIFY COLUMN `formFields` json DEFAULT NULL COMMENT '下单自定义表单字段定义（JSON 数组，供代充等模式采集账号信息）',
    MODIFY COLUMN `supplierKey` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '上游供应商对接标识（如 newapi / manual）',
    MODIFY COLUMN `supplierConfig` json DEFAULT NULL COMMENT '上游供应商接口配置参数（JSON）',
    MODIFY COLUMN `requireLogin` tinyint(1) NOT NULL DEFAULT '0' COMMENT '是否强制要求登录后才能下单（0 允许游客 / 1 需登录）',
    MODIFY COLUMN `status` enum('ACTIVE','INACTIVE') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVE' COMMENT '商品上下架状态（ACTIVE 上架中 / INACTIVE 已下架）',
    MODIFY COLUMN `sort` int NOT NULL DEFAULT '0' COMMENT '排序权重（数值越小越靠前）',
    MODIFY COLUMN `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '商品创建时间',
    MODIFY COLUMN `updatedAt` datetime(3) NOT NULL COMMENT '商品最后更新时间',
    COMMENT = '商品主表（AI 会员、拼车席位、官方代充、New-API 算力等商品定义）';

-- Sku: 商品规格价格表（各时长/面额规格、售价、划线价、购买限额）
ALTER TABLE `Sku`
    MODIFY COLUMN `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '商品规格 SKU 唯一 ID',
    MODIFY COLUMN `productId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '所属商品 ID（关联 Product.id）',
    MODIFY COLUMN `name` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '规格中文名称（如 1 个月标准版）',
    MODIFY COLUMN `nameEn` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '规格英文名称',
    MODIFY COLUMN `price` decimal(10,2) NOT NULL COMMENT '当前实际销售单价（元）',
    MODIFY COLUMN `originalPrice` decimal(10,2) DEFAULT NULL COMMENT '划线原价（元，用于促销对比展示）',
    MODIFY COLUMN `durationDays` int DEFAULT NULL COMMENT '有效天数（主要供 SHARED 拼车席位与订阅型商品计算到期日）',
    MODIFY COLUMN `newapiQuota` int DEFAULT NULL COMMENT 'New-API 自动发放额度数值（1 美元对应 500000 额度等）',
    MODIFY COLUMN `minQty` int NOT NULL DEFAULT '1' COMMENT '单笔订单最小购买数量',
    MODIFY COLUMN `maxQty` int NOT NULL DEFAULT '10' COMMENT '单笔订单最大购买数量',
    MODIFY COLUMN `status` enum('ACTIVE','INACTIVE') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVE' COMMENT '规格启用状态（ACTIVE 在售 / INACTIVE 停售）',
    MODIFY COLUMN `sort` int NOT NULL DEFAULT '0' COMMENT '规格排序权重（数值越小越靠前）',
    MODIFY COLUMN `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '规格创建时间',
    MODIFY COLUMN `updatedAt` datetime(3) NOT NULL COMMENT '规格最后更新时间',
    COMMENT = '商品规格价格表（各时长/面额规格、售价、划线价、购买限额）';

-- CardKey: 卡密库存池表（自动发卡模式的兑换码/密钥库存与锁定售出状态）
ALTER TABLE `CardKey`
    MODIFY COLUMN `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '卡密库存唯一 ID',
    MODIFY COLUMN `skuId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '所属规格 SKU ID（关联 Sku.id）',
    MODIFY COLUMN `content` text COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '卡密兑换码或密钥明文内容',
    MODIFY COLUMN `status` enum('AVAILABLE','LOCKED','SOLD') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'AVAILABLE' COMMENT '卡密库存状态（AVAILABLE 可售 / LOCKED 待支付锁定中 / SOLD 已售出）',
    MODIFY COLUMN `orderId` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '关联占用的订单 ID（关联 Order.id）',
    MODIFY COLUMN `lockedUntil` datetime(3) DEFAULT NULL COMMENT '下单锁定释放截止时间（超时未付款由 Worker 自动解锁）',
    MODIFY COLUMN `soldAt` datetime(3) DEFAULT NULL COMMENT '支付成功正式售出时间',
    MODIFY COLUMN `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '卡密入库时间',
    COMMENT = '卡密库存池表（自动发卡模式的兑换码/密钥库存与锁定售出状态）';

-- SharedAccount: 共享账号母号池表（ChatGPT Team 等拼车母号账密与最大席位数）
ALTER TABLE `SharedAccount`
    MODIFY COLUMN `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '共享母号唯一 ID',
    MODIFY COLUMN `productId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '所属拼车商品 ID（关联 Product.id）',
    MODIFY COLUMN `username` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '共享母号登录账号/邮箱',
    MODIFY COLUMN `password` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '共享母号当前登录密码（管理员一键换密后自动同步前台）',
    MODIFY COLUMN `extraInfo` text COLLATE utf8mb4_unicode_ci COMMENT '共享号补充使用说明（如团队空间名称、2FA 说明）',
    MODIFY COLUMN `maxSeats` int NOT NULL DEFAULT '5' COMMENT '该母号允许分配的最大拼车席位数',
    MODIFY COLUMN `expiresAt` datetime(3) NOT NULL COMMENT '母号订阅总体到期时间',
    MODIFY COLUMN `status` enum('ACTIVE','INACTIVE') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVE' COMMENT '母号池启用状态（ACTIVE 启用分配 / INACTIVE 停用）',
    MODIFY COLUMN `reminderSent` tinyint(1) NOT NULL DEFAULT '0' COMMENT '母号即将到期告警通知是否已发送（0 未发送 / 1 已发送）',
    MODIFY COLUMN `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '母号录入创建时间',
    MODIFY COLUMN `updatedAt` datetime(3) NOT NULL COMMENT '母号信息（含同步改密）最后更新时间',
    COMMENT = '共享账号母号池表（ChatGPT Team 等拼车母号账密与最大席位数）';

-- SharedSeat: 共享拼车席位分配表（用户购买的拼车子席位、有效期与到期提醒状态）
ALTER TABLE `SharedSeat`
    MODIFY COLUMN `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '拼车子席位唯一 ID',
    MODIFY COLUMN `accountId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '所属共享母号 ID（关联 SharedAccount.id）',
    MODIFY COLUMN `orderId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '来源订单 ID（关联 Order.id）',
    MODIFY COLUMN `userId` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '席位归属会员 ID（游客下单可为 NULL）',
    MODIFY COLUMN `startAt` datetime(3) DEFAULT NULL COMMENT '席位开始生效时间',
    MODIFY COLUMN `endAt` datetime(3) DEFAULT NULL COMMENT '席位到期失效时间（续费时自动延长）',
    MODIFY COLUMN `status` enum('PENDING','ACTIVE','EXPIRED','RELEASED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING' COMMENT '席位状态（PENDING 待激活 / ACTIVE 生效中 / EXPIRED 已过期 / RELEASED 已释放回收）',
    MODIFY COLUMN `remindedAt` datetime(3) DEFAULT NULL COMMENT '到期续费提醒通知发送时间',
    MODIFY COLUMN `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '席位分配创建时间',
    MODIFY COLUMN `updatedAt` datetime(3) NOT NULL COMMENT '席位最后更新时间',
    COMMENT = '共享拼车席位分配表（用户购买的拼车子席位、有效期与到期提醒状态）';

-- Order: 交易订单主表（会员/游客下单、履约发货内容、代充表单、代理归属与状态）
ALTER TABLE `Order`
    MODIFY COLUMN `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '订单内部唯一 ID（cuid）',
    MODIFY COLUMN `orderNo` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '对外展示与查单用订单号（唯一，如时间戳+随机数）',
    MODIFY COLUMN `userId` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '下单会员 ID（游客免登录下单时为 NULL）',
    MODIFY COLUMN `guestEmail` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '游客查单与接收发货邮件的联系邮箱',
    MODIFY COLUMN `queryPasswordHash` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '游客查单密码哈希（选填，用于保护匿名订单详情）',
    MODIFY COLUMN `skuId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '购买的规格 SKU ID（关联 Sku.id）',
    MODIFY COLUMN `productSnapshot` json NOT NULL COMMENT '下单时刻商品与规格快照 JSON（防止改名改价影响历史订单）',
    MODIFY COLUMN `deliveryType` enum('CARD','MANUAL','SHARED','NEWAPI') COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '订单履约发货模式（CARD / MANUAL / SHARED / NEWAPI）',
    MODIFY COLUMN `quantity` int NOT NULL COMMENT '购买数量',
    MODIFY COLUMN `unitPrice` decimal(10,2) NOT NULL COMMENT '下单时商品单价（元）',
    MODIFY COLUMN `discountAmount` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT '优惠券抵扣金额（元）',
    MODIFY COLUMN `totalAmount` decimal(10,2) NOT NULL COMMENT '订单实付总金额（元）',
    MODIFY COLUMN `couponId` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '使用的优惠券 ID（关联 Coupon.id）',
    MODIFY COLUMN `payChannel` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '支付渠道标识（如 mock / alipay / wxpay）',
    MODIFY COLUMN `status` enum('PENDING','PAID','PROCESSING','COMPLETED','FAILED','REFUNDED','CANCELLED','EXPIRED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING' COMMENT '订单状态（PENDING 待支付 / PAID 已支付待发货 / PROCESSING 履约中 / COMPLETED 已完成 / FAILED 失败 / REFUNDED 已退款 / CANCELLED 已取消 / EXPIRED 已超时关闭）',
    MODIFY COLUMN `needsAttention` tinyint(1) NOT NULL DEFAULT '0' COMMENT '是否异常需人工介入处理（如 New-API 出码失败标记为 1）',
    MODIFY COLUMN `formData` json DEFAULT NULL COMMENT '买家提交的代充账号或表单参数 JSON',
    MODIFY COLUMN `deliveryContent` text COLLATE utf8mb4_unicode_ci COMMENT '已发放的卡密或系统发货凭证内容',
    MODIFY COLUMN `receipt` text COLLATE utf8mb4_unicode_ci COMMENT '管理员/客服完成人工代充后填写的执行回执或备注',
    MODIFY COLUMN `agentId` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '推广返佣归属代理用户 ID（关联 User.id）',
    MODIFY COLUMN `renewSeatId` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '若为席位续费单，关联的原拼车席位 SharedSeat.id',
    MODIFY COLUMN `supplierOrderId` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '上游供应商侧外部订单号',
    MODIFY COLUMN `supplierStatus` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '上游供应商实时履约状态标识',
    MODIFY COLUMN `retryCount` int NOT NULL DEFAULT '0' COMMENT '自动履约失败后的重试次数',
    MODIFY COLUMN `expiresAt` datetime(3) NOT NULL COMMENT '未支付订单自动超时关闭截止时间',
    MODIFY COLUMN `paidAt` datetime(3) DEFAULT NULL COMMENT '买家实际付款完成时间',
    MODIFY COLUMN `completedAt` datetime(3) DEFAULT NULL COMMENT '订单完成发货履约时间',
    MODIFY COLUMN `ip` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '下单客户端来源 IP 地址',
    MODIFY COLUMN `adminNote` text COLLATE utf8mb4_unicode_ci COMMENT '后台管理员/客服内部备注（如退款原因）',
    MODIFY COLUMN `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '订单创建时间',
    MODIFY COLUMN `updatedAt` datetime(3) NOT NULL COMMENT '订单最后更新时间',
    COMMENT = '交易订单主表（会员/游客下单、履约发货内容、代充表单、代理归属与状态）';

-- Payment: 支付流水记录表（订单关联的支付渠道回调流水号与实付金额）
ALTER TABLE `Payment`
    MODIFY COLUMN `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '支付流水记录唯一 ID',
    MODIFY COLUMN `orderId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '关联订单 ID（关联 Order.id）',
    MODIFY COLUMN `channel` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '支付通道标识（如 mock / alipay / wxpay）',
    MODIFY COLUMN `tradeNo` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '第三方支付平台或模拟支付唯一流水号（防重复回调）',
    MODIFY COLUMN `amount` decimal(10,2) NOT NULL COMMENT '本笔回调实收金额（元）',
    MODIFY COLUMN `status` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '支付流水状态（如 SUCCESS / FAILED）',
    MODIFY COLUMN `raw` json DEFAULT NULL COMMENT '支付渠道回调原始报文 JSON',
    MODIFY COLUMN `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '支付回调入账时间',
    COMMENT = '支付流水记录表（订单关联的支付渠道回调流水号与实付金额）';

-- Commission: 推广返佣明细表（每笔推广订单产生的佣金、冻结期与解冻/冲正状态）
ALTER TABLE `Commission`
    MODIFY COLUMN `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '返佣记录唯一 ID',
    MODIFY COLUMN `agentId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '获得佣金的代理用户 ID（关联 User.id）',
    MODIFY COLUMN `orderId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '产生本笔佣金的订单 ID（唯一，每单至多一条返佣）',
    MODIFY COLUMN `rate` decimal(5,4) NOT NULL COMMENT '本笔订单最终生效的返佣比例',
    MODIFY COLUMN `amount` decimal(10,2) NOT NULL COMMENT '本笔应得佣金金额（元）',
    MODIFY COLUMN `status` enum('FROZEN','AVAILABLE','CANCELLED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'FROZEN' COMMENT '佣金状态（FROZEN 冻结观察中 / AVAILABLE 已解冻入账 / CANCELLED 已退款冲正）',
    MODIFY COLUMN `unfreezeAt` datetime(3) NOT NULL COMMENT '佣金预计自动解冻时间（由后台 Worker 到点解冻）',
    MODIFY COLUMN `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '佣金记录创建时间',
    MODIFY COLUMN `updatedAt` datetime(3) NOT NULL COMMENT '佣金状态最后更新时间',
    COMMENT = '推广返佣明细表（每笔推广订单产生的佣金、冻结期与解冻/冲正状态）';

-- CommissionLog: 佣金余额变动流水表（佣金解冻入账、提现扣减、驳回退回等账变记录）
ALTER TABLE `CommissionLog`
    MODIFY COLUMN `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '佣金流水唯一 ID',
    MODIFY COLUMN `userId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '代理用户 ID（关联 User.id）',
    MODIFY COLUMN `change` decimal(10,2) NOT NULL COMMENT '余额变动金额（元，正数为入账，负数为扣款）',
    MODIFY COLUMN `balanceAfter` decimal(10,2) NOT NULL COMMENT '本次变动后的可用佣金余额快照（元）',
    MODIFY COLUMN `type` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '账变类型（如 UNFREEZE 佣金解冻 / WITHDRAW 提现冻结 / WITHDRAW_REJECT 提现驳回退回 / REFUND_CLAWBACK 订单退款冲正 / ADMIN_ADJUST 后台调账）',
    MODIFY COLUMN `refId` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '关联业务单据 ID（如 Commission.id / Withdrawal.id / Order.id）',
    MODIFY COLUMN `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '账变流水发生时间',
    COMMENT = '佣金余额变动流水表（佣金解冻入账、提现扣减、驳回退回等账变记录）';

-- Withdrawal: 佣金提现申请表（推广代理支付宝提现申请与后台打款/驳回审核记录）
ALTER TABLE `Withdrawal`
    MODIFY COLUMN `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '提现申请唯一 ID',
    MODIFY COLUMN `userId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '发起提现的代理用户 ID（关联 User.id）',
    MODIFY COLUMN `amount` decimal(10,2) NOT NULL COMMENT '申请提现金额（元）',
    MODIFY COLUMN `alipayAccount` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '收款支付宝账号（手机号或邮箱）',
    MODIFY COLUMN `realName` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '收款支付宝账户实名姓名',
    MODIFY COLUMN `status` enum('PENDING','PAID','REJECTED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING' COMMENT '提现审核状态（PENDING 待审核 / PAID 已打款完成 / REJECTED 已驳回并退回余额）',
    MODIFY COLUMN `adminNote` text COLLATE utf8mb4_unicode_ci COMMENT '审核备注或打款回执单号/驳回理由',
    MODIFY COLUMN `processedById` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '审核处理该笔提现的管理员 ID（关联 User.id）',
    MODIFY COLUMN `processedAt` datetime(3) DEFAULT NULL COMMENT '提现审核处理完成时间',
    MODIFY COLUMN `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '提现申请提交时间',
    MODIFY COLUMN `updatedAt` datetime(3) NOT NULL COMMENT '提现记录最后更新时间',
    COMMENT = '佣金提现申请表（推广代理支付宝提现申请与后台打款/驳回审核记录）';

-- Coupon: 优惠券配置表（折扣券/满减券代码、门槛金额、可用次数与商品范围）
ALTER TABLE `Coupon`
    MODIFY COLUMN `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '优惠券唯一 ID',
    MODIFY COLUMN `code` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '优惠码字符串（唯一，如 WELCOME10）',
    MODIFY COLUMN `type` enum('PERCENT','FIXED') COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '优惠类型（PERCENT 折扣券 / FIXED 固定减免券）',
    MODIFY COLUMN `value` decimal(10,2) NOT NULL COMMENT '优惠数值（PERCENT 传折扣如 10 表示 10% OFF / FIXED 传直减金额元）',
    MODIFY COLUMN `minAmount` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT '最低订单满减门槛金额（元，0 表示无门槛）',
    MODIFY COLUMN `maxUses` int DEFAULT NULL COMMENT '全站总可用次数上限（为空表示不限总次数）',
    MODIFY COLUMN `usedCount` int NOT NULL DEFAULT '0' COMMENT '累计已核销使用次数',
    MODIFY COLUMN `perUserLimit` int NOT NULL DEFAULT '1' COMMENT '单个用户/邮箱限领使用次数',
    MODIFY COLUMN `productIds` json DEFAULT NULL COMMENT '限定适用商品 ID 列表 JSON（为空表示全店通用）',
    MODIFY COLUMN `startsAt` datetime(3) DEFAULT NULL COMMENT '优惠券生效开始时间（为空表示立即生效）',
    MODIFY COLUMN `endsAt` datetime(3) DEFAULT NULL COMMENT '优惠券过期结束时间（为空表示长期有效）',
    MODIFY COLUMN `status` enum('ACTIVE','INACTIVE') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVE' COMMENT '优惠券启用状态（ACTIVE 启用 / INACTIVE 停用）',
    MODIFY COLUMN `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '优惠券创建时间',
    MODIFY COLUMN `updatedAt` datetime(3) NOT NULL COMMENT '优惠券最后更新时间',
    COMMENT = '优惠券配置表（折扣券/满减券代码、门槛金额、可用次数与商品范围）';

-- Ticket: 售后工单主表（会员或游客提交的售后/远程协助工单与处理状态）
ALTER TABLE `Ticket`
    MODIFY COLUMN `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '售后工单唯一 ID',
    MODIFY COLUMN `userId` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '提交工单的会员 ID（游客工单为 NULL）',
    MODIFY COLUMN `orderId` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '关联售后订单 ID（可为空）',
    MODIFY COLUMN `guestEmail` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '游客工单联系与通知邮箱',
    MODIFY COLUMN `subject` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '工单问题主题/标题',
    MODIFY COLUMN `status` enum('OPEN','REPLIED','CLOSED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'OPEN' COMMENT '工单处理状态（OPEN 待受理 / REPLIED 已回复处理中 / CLOSED 已结单关闭）',
    MODIFY COLUMN `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '工单提交创建时间',
    MODIFY COLUMN `updatedAt` datetime(3) NOT NULL COMMENT '工单最后回复更新时间',
    COMMENT = '售后工单主表（会员或游客提交的售后/远程协助工单与处理状态）';

-- TicketMessage: 售后工单对话消息表（工单内用户、客服、管理员往来回复内容）
ALTER TABLE `TicketMessage`
    MODIFY COLUMN `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '工单消息唯一 ID',
    MODIFY COLUMN `ticketId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '所属售后工单 ID（关联 Ticket.id）',
    MODIFY COLUMN `authorType` enum('USER','STAFF','ADMIN') COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '发送人身份类型（USER 买家 / STAFF 客服 / ADMIN 管理员）',
    MODIFY COLUMN `authorId` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '发送人用户 ID（游客本人回复时为 NULL）',
    MODIFY COLUMN `content` text COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '消息正文内容',
    MODIFY COLUMN `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '消息发送时间',
    COMMENT = '售后工单对话消息表（工单内用户、客服、管理员往来回复内容）';

-- Announcement: 系统公告表（前台公告中心展示的置顶通知、上新与维护动态）
ALTER TABLE `Announcement`
    MODIFY COLUMN `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '系统公告唯一 ID',
    MODIFY COLUMN `title` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '公告中文标题',
    MODIFY COLUMN `titleEn` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '公告英文标题',
    MODIFY COLUMN `content` text COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '公告中文正文内容（支持 Markdown）',
    MODIFY COLUMN `contentEn` text COLLATE utf8mb4_unicode_ci COMMENT '公告英文正文内容',
    MODIFY COLUMN `pinned` tinyint(1) NOT NULL DEFAULT '0' COMMENT '是否置顶推荐展示（0 普通 / 1 置顶）',
    MODIFY COLUMN `published` tinyint(1) NOT NULL DEFAULT '1' COMMENT '是否在前台公开发布展示（0 草稿隐藏 / 1 已发布）',
    MODIFY COLUMN `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '公告发布创建时间',
    MODIFY COLUMN `updatedAt` datetime(3) NOT NULL COMMENT '公告最后修改时间',
    COMMENT = '系统公告表（前台公告中心展示的置顶通知、上新与维护动态）';

-- Article: 帮助中心文章表（常见问题 FAQ 与环境接入完整教程，中英双语）
ALTER TABLE `Article`
    MODIFY COLUMN `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '文章唯一 ID',
    MODIFY COLUMN `type` enum('FAQ','TUTORIAL') COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '文章栏目分类（FAQ 常见问题 / TUTORIAL 接入教程）',
    MODIFY COLUMN `title` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '文章中文标题',
    MODIFY COLUMN `titleEn` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '文章英文标题',
    MODIFY COLUMN `content` text COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '文章中文正文内容（支持 Markdown）',
    MODIFY COLUMN `contentEn` text COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '文章英文正文内容',
    MODIFY COLUMN `sort` int NOT NULL DEFAULT '0' COMMENT '排序权重（数值越小越靠前）',
    MODIFY COLUMN `published` tinyint(1) NOT NULL DEFAULT '1' COMMENT '是否公开展示（0 隐藏 / 1 已发布）',
    MODIFY COLUMN `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '文章创建时间',
    MODIFY COLUMN `updatedAt` datetime(3) NOT NULL COMMENT '文章最后更新时间',
    COMMENT = '帮助中心文章表（常见问题 FAQ 与环境接入完整教程，中英双语）';

-- Setting: 系统全局配置表（键值 JSON 存储站点信息、SMTP 邮件、模拟支付、New-API、返佣规则等）
ALTER TABLE `Setting`
    MODIFY COLUMN `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '配置项唯一 ID',
    MODIFY COLUMN `key` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '系统配置键名（唯一，如 site / smtp / mockPay / newapi / telegram / wechatWork / affiliate / security）',
    MODIFY COLUMN `value` json NOT NULL COMMENT '配置内容 JSON 对象（含站点名、SMTP 发信、返佣及开关配置）',
    MODIFY COLUMN `updatedAt` datetime(3) NOT NULL COMMENT '配置最后保存时间',
    COMMENT = '系统全局配置表（键值 JSON 存储站点信息、SMTP 邮件、模拟支付、New-API、返佣规则等）';

-- AdminLog: 后台操作审计日志表（管理员与客服关键后台操作记录与来源 IP）
ALTER TABLE `AdminLog`
    MODIFY COLUMN `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '审计日志唯一 ID',
    MODIFY COLUMN `userId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '执行后台操作的管理员/客服用户 ID（关联 User.id）',
    MODIFY COLUMN `action` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '操作动作编码（如 ORDER_FULFILL / SETTINGS_UPDATE / SEAT_ROTATE）',
    MODIFY COLUMN `target` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '操作目标对象标识（如订单号、用户 ID 或配置 key）',
    MODIFY COLUMN `detail` json DEFAULT NULL COMMENT '操作变更详情 JSON',
    MODIFY COLUMN `ip` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '操作发起人的客户端 IP 地址',
    MODIFY COLUMN `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '操作日志记录时间',
    COMMENT = '后台操作审计日志表（管理员与客服关键后台操作记录与来源 IP）';
