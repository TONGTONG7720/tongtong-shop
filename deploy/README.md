# AI 会员商城 · 生产环境部署指南

## 1. 准备域名与服务器
1. 准备一台 Ubuntu 22.04 / Debian 12 海外云服务器（免备案），放行防火墙 `80`、`443`、`22` 端口。
2. 在域名 DNS 解析后台添加 A 记录：
   - 主站点域名（例如 `shop.example.com`）→ 服务器公网 IP
   - （可选）New-API 控制台子域名（例如 `api.example.com`）→ 服务器公网 IP

## 2. 安装 Docker 与 Docker Compose
```bash
curl -fsSL https://get.docker.com | sh
systemctl enable --now docker
```

## 3. 上传代码并配置环境变量
```bash
cd /opt/ai-shop
cp .env.production.example deploy/.env
# 编辑 deploy/.env，填入域名、强密码与管理员账号
nano deploy/.env
```

## 4. 启动全部服务
```bash
cd /opt/ai-shop/deploy
docker compose --env-file .env up -d --build
```
查看容器状态：
```bash
docker compose ps
docker compose logs -f app worker
```

## 5. 初始化管理员与示例数据
首次启动后执行一次种子脚本创建管理员账号与默认配置：
```bash
docker compose exec app npx tsx prisma/seed.ts
```

## 6. 配置 New-API 与彩虹易支付
1. 访问 `https://你的API域名` 完成 New-API 初始化，创建管理员 Access Token。
2. 登录商城后台 `https://你的主域名/admin` → **系统设置**：
   - **New-API 对接**：填入 `http://new-api:3000`（容器内网直连）或 `https://你的API域名`、Access Token 与用户 ID（通常 `1`），点击「测试 New-API 连接」。
   - **彩虹易支付**：填入商户网关地址、`pid`、MD5 `key`，开启支付宝/微信通道。
   - 易支付异步回调地址为：`https://你的主域名/api/pay/yipay/notify`
   - **SMTP 邮件 / TG / 企业微信**：按需配置并点击测试按钮验证。
