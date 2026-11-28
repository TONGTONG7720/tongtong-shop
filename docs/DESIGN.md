# AI 会员商城架构与数据模型设计（DESIGN.md）

## 1. 核心架构与技术选型
- **框架**：Next.js（App Router，TypeScript，standalone 输出），前台与管理后台共用同一代码库。
- **UI 与动效**：Tailwind CSS + shadcn/ui + `motion`（Framer Motion）+ `next-themes`（默认暗色科技风，支持亮色切换）+ `lucide-react` + `simple-icons`。
- **国际化**：`next-intl`，默认语言中文 `zh`，支持英文 `en`，配置 `localePrefix: 'as-needed'`。
- **数据库与缓存**：MySQL 8（Prisma ORM + `Decimal(10,2)` 精确金额计算，禁止浮点数）+ Redis（ioredis：设置缓存、接口限频、Worker 分布式锁）。
- **后台任务**：独立 Node 进程 `src/worker/index.ts`（`tsup` 打包为 `dist/worker.js`，`node-cron` 每分钟调度一次）。

## 2. 业务交付模型（4 种模式混用）
1. **CARD（卡密自动发货）**：
   - 下单事务内执行 `SELECT id FROM CardKey WHERE skuId=? AND status='AVAILABLE' LIMIT ? FOR UPDATE SKIP LOCKED`，将选中的卡密置为 `LOCKED`，记录 `orderId` 与 `lockedUntil`。
   - 支付成功后在 `fulfill` 中将 `LOCKED -> SOLD`，写入 `deliveryContent` 与 `soldAt`，订单置为 `COMPLETED`。
   - 超时未付由 Worker 释放回 `AVAILABLE`。
2. **MANUAL（代充/代开通）**：
   - 商品支持自定义下单表单字段 `formFields`（JSON 数组 `[{key,label,labelEn,type,required}]`）。
   - 付款后状态进入 `PROCESSING`；若配置了 `supplierKey`，自动调用供应商适配器 `submit()` 提交上游并保存 `supplierOrderId`，否则由客服/管理员在后台手动完成并填写 `receipt` 回执；支持失败标记与退款冲正。
3. **SHARED（共享账号/拼车座位池）**：
   - 后台维护 `SharedAccount` 账号池（`maxSeats` 座位数、账号本身 `expiresAt` 到期时间、实时密码）。
   - 下单购买 N 天座位时，行锁选取 `status='ACTIVE'`、`expiresAt >= now + durationDays` 且当前 `ACTIVE + PENDING` 座位数 `< maxSeats` 的账号，新建 `PENDING` 座位。
   - 付款成功后座位转为 `ACTIVE`，设置 `startAt = now`、`endAt = now + durationDays`。
   - 支持续费延长（校验 `account.expiresAt >= max(now, seat.endAt) + durationDays`，否则提示购买新座位）。
   - 客户查看订单/座位时实时读取 `SharedAccount` 当前密码，管理员改密后在用客户立即可见。
4. **NEWAPI（API 额度实时兑换码）**：
   - 付款成功后调用配置的 new-api 实例 `POST {base}/api/redemption/`（Header: `Authorization: Bearer {accessToken}`, `New-Api-User: {userId}`）生成兑换码并直接写入 `deliveryContent`、置为 `COMPLETED`。
   - 若调用失败，订单转 `PROCESSING` 由 Worker 每分钟重试，最多 3 次，超限标记 `needsAttention=true` 并推送告警。

## 3. 支付与资金安全
- **支付渠道**：彩虹易支付 V1 MD5 协议（`submit.php` 跳转 + `/api/pay/yipay/notify` GET/POST 异步回调）+ 非生产环境专用模拟支付（`/pay/mock/[orderNo]`，需 `NODE_ENV !== 'production'` 且后台开关开启）。
- **幂等与并发**：
  - `markPaid` 在事务内条件更新 `Order.status IN ('PENDING','EXPIRED') -> 'PAID'`，并按唯一索引 `Payment.tradeNo` 写入流水。
  - 严格校验回调签名、商户 `pid`、`trade_status === 'TRADE_SUCCESS'` 及金额 `money == totalAmount`。
  - 若支付到达时订单已 `EXPIRED`，尝试重新锁库存，失败则标记 `needsAttention=true` 并通知管理员。
- **定价**：服务端根据 SKU 单价、数量及优惠券（PERCENT / FIXED，校验门槛、有效期、总次数、每人限次、适用商品）计算总额，最低 `0.01`；优惠券 `usedCount` 仅在付款成功后扣减。

## 4. 一级代理返佣与提现
- **归属规则**：中间件识别 URL `?aff=CODE` 写入 `aff` Cookie（默认 30 天，Last-Click 覆盖）。注册时写入永久 `referrerId`。下单归属：`user.referrerId` 优先，其次 `aff` Cookie；自买不返佣。
- **佣金计算**：比例优先级为 `agent.customCommissionRate ?? product.commissionRate ?? defaultCommissionRate (0.10)`。佣金 `floor(totalAmount * rate, 2)` 向下取整到 `0.01`。
- **结算与冲正**：订单 `COMPLETED` 时生成 `FROZEN` 佣金，默认冻结 7 天；到期后 Worker 在事务内转为 `AVAILABLE` 并增加 `User.commissionBalance` 与 `CommissionLog`。退款时：`FROZEN -> CANCELLED`；已 `AVAILABLE` 则从 `commissionBalance` 扣回（允许扣成负数）并写流水。
- **提现**：满最低门槛（默认 50 元）且无其他 `PENDING` 提现时可申请支付宝提现，使用条件 SQL `WHERE commissionBalance >= amount` 原子扣减余额；驳回则退回余额。

## 5. 角色权限与安全
- **角色**：`USER`、`STAFF`、`ADMIN`。
  - `STAFF` 仅可访问后台订单（查看、处理代充）与售后工单。
  - `ADMIN` 拥有全部后台权限，关键写操作全部记录 `AdminLog`。
- **订单访问控制**：仅订单所属登录用户，或通过「订单号 + 查询密码」校验后签发专属签名 Cookie 的访客可查看交付内容与共享账密。
- **防刷**：Redis 固定窗口限频（登录、注册、验证码、下单、查询、工单）+ 可选 Cloudflare Turnstile 服务端验证。

## 6. 数据模型概览
详见 `prisma/schema.prisma`，核心模型包含：`User`、`Session`、`EmailCode`、`Category`、`Product`、`Sku`、`CardKey`、`SharedAccount`、`SharedSeat`、`Order`、`Payment`、`Commission`、`CommissionLog`、`Withdrawal`、`Coupon`、`Ticket`、`TicketMessage`、`Announcement`、`Article`、`Setting`、`AdminLog`。
