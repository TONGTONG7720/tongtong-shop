#!/usr/bin/env bash
set -euo pipefail

TARGET_DOMAIN="${TARGET_DOMAIN:-tongtongshop.online}"
TARGET_API_DOMAIN="${TARGET_API_DOMAIN:-api.${TARGET_DOMAIN}}"
TARGET_ADMIN_EMAIL="${TARGET_ADMIN_EMAIL:-2386656255@qq.com}"
TARGET_ADMIN_PASSWORD="${TARGET_ADMIN_PASSWORD:-}"
APP_DIR="/opt/ai-shop"
DEPLOY_DIR="${APP_DIR}/deploy"
TAR_PATH="/opt/ai-shop.tar.gz"
ENV_FILE="${DEPLOY_DIR}/.env"

echo "[1/7] 检查并配置 4GB Swap 虚拟内存 (适配 2C2G 服务器)..."
if ! swapon --show | grep -q '/swapfile'; then
  if [ ! -f /swapfile ]; then
    fallocate -l 4G /swapfile 2>/dev/null || dd if=/dev/zero of=/swapfile bs=1M count=4096 status=none
    chmod 600 /swapfile
    mkswap /swapfile >/dev/null
  fi
  swapon /swapfile
fi
if ! grep -q '^/swapfile ' /etc/fstab; then
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
sysctl -w vm.swappiness=60 >/dev/null 2>&1 || true
if ! grep -q '^vm\.swappiness=' /etc/sysctl.conf 2>/dev/null; then
  echo 'vm.swappiness=60' >> /etc/sysctl.conf
fi

echo "[2/7] 检查并安装 Docker 与 Docker Compose..."
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sh
fi
systemctl enable --now docker
if ! docker compose version >/dev/null 2>&1; then
  apt-get update -qq && apt-get install -y -qq docker-compose-plugin
fi
if command -v ufw >/dev/null 2>&1 && ufw status 2>/dev/null | grep -q "Status: active"; then
  ufw allow 22/tcp >/dev/null || true
  ufw allow 80/tcp >/dev/null || true
  ufw allow 443/tcp >/dev/null || true
fi

echo "[3/7] 准备应用代码目录 ${APP_DIR}..."
mkdir -p "${APP_DIR}"
if [ -f "${TAR_PATH}" ]; then
  tar -xzf "${TAR_PATH}" -C "${APP_DIR}"
  rm -f "${TAR_PATH}"
fi

echo "[4/7] 生成/更新生产环境配置文件 ${ENV_FILE}..."
if [ ! -f "${ENV_FILE}" ]; then
  MYSQL_ROOT_PW="$(openssl rand -hex 16)"
  MYSQL_USER_PW="$(openssl rand -hex 16)"
  SESSION_SEC="$(openssl rand -hex 32)"
  NEWAPI_SEC="$(openssl rand -hex 32)"
  if [ -z "${TARGET_ADMIN_PASSWORD}" ]; then
    INIT_ADMIN_PW="TongShop@$(openssl rand -hex 4)"
  else
    INIT_ADMIN_PW="${TARGET_ADMIN_PASSWORD}"
  fi
  cat > "${ENV_FILE}" <<EOF
DOMAIN=${TARGET_DOMAIN}
API_DOMAIN=${TARGET_API_DOMAIN}
MYSQL_ROOT_PASSWORD=${MYSQL_ROOT_PW}
MYSQL_PASSWORD=${MYSQL_USER_PW}
SESSION_SECRET=${SESSION_SEC}
NEWAPI_SESSION_SECRET=${NEWAPI_SEC}
ADMIN_EMAIL=${TARGET_ADMIN_EMAIL}
ADMIN_PASSWORD=${INIT_ADMIN_PW}
EOF
  chmod 600 "${ENV_FILE}"
else
  if grep -q '^DOMAIN=' "${ENV_FILE}"; then
    sed -i "s|^DOMAIN=.*|DOMAIN=${TARGET_DOMAIN}|" "${ENV_FILE}"
  else
    echo "DOMAIN=${TARGET_DOMAIN}" >> "${ENV_FILE}"
  fi
  if grep -q '^API_DOMAIN=' "${ENV_FILE}"; then
    sed -i "s|^API_DOMAIN=.*|API_DOMAIN=${TARGET_API_DOMAIN}|" "${ENV_FILE}"
  else
    echo "API_DOMAIN=${TARGET_API_DOMAIN}" >> "${ENV_FILE}"
  fi
  chmod 600 "${ENV_FILE}"
fi

echo "[5/7] 临时暂停旧容器释放内存，构建新镜像并启动全部服务..."
cd "${DEPLOY_DIR}"
docker compose --env-file .env stop || true
docker compose --env-file .env build app
docker compose --env-file .env up -d --no-build

echo "[6/7] 等待数据库迁移完成并检测商城服务就绪..."
APP_READY=0
for _ in $(seq 1 45); do
  if docker compose --env-file .env exec -T app sh -c "nc -z 127.0.0.1 3000 2>/dev/null || node -e \"const net=require('net');const s=net.connect(3000,'127.0.0.1',()=>{s.end();process.exit(0)});s.on('error',()=>process.exit(1));setTimeout(()=>process.exit(1),1500)\"" >/dev/null 2>&1; then
    APP_READY=1
    break
  fi
  sleep 2
done
if [ "${APP_READY}" -ne 1 ]; then
  echo "❌ 商城服务在 90 秒内未就绪，请检查日志："
  docker compose --env-file .env logs --tail=60 app mysql
  exit 1
fi

echo "[7/7] 初始化生产基础数据、数据库中文注释及同步本地支付/邮箱配置..."
docker compose --env-file .env exec -T -e SEED_DEMO_STOCK=false app node dist/seed.js
docker compose --env-file .env exec -T app node dist/add-comments.js

LOCAL_SETTINGS="${DEPLOY_DIR}/.local-settings.json"
if [ -f "${LOCAL_SETTINGS}" ]; then
  cat "${LOCAL_SETTINGS}" | docker compose --env-file .env exec -T app sh -c "cat > /tmp/local-settings.json"
  docker compose --env-file .env exec -T app node dist/import-settings.js /tmp/local-settings.json
  rm -f "${LOCAL_SETTINGS}"
  docker compose --env-file .env exec -T app rm -f /tmp/local-settings.json >/dev/null 2>&1 || true
fi

OUT_DOMAIN="$(grep -m1 '^DOMAIN=' "${ENV_FILE}" | cut -d= -f2-)"
OUT_API_DOMAIN="$(grep -m1 '^API_DOMAIN=' "${ENV_FILE}" | cut -d= -f2-)"
OUT_ADMIN_EMAIL="$(grep -m1 '^ADMIN_EMAIL=' "${ENV_FILE}" | cut -d= -f2-)"
OUT_ADMIN_PASSWORD="$(grep -m1 '^ADMIN_PASSWORD=' "${ENV_FILE}" | cut -d= -f2-)"

echo ""
echo "================================================================"
echo "  瞳瞳 super shop 生产环境部署完成！"
echo "================================================================"
echo "  商城前台:         https://${OUT_DOMAIN}"
echo "  商城后台:         https://${OUT_DOMAIN}/admin"
echo "  New-API 网关:     https://${OUT_API_DOMAIN}"
echo "  易支付异步回调:   https://${OUT_DOMAIN}/api/pay/yipay/notify"
echo "  超级管理员账号:   ${OUT_ADMIN_EMAIL}"
echo "  初始登录密码:     ${OUT_ADMIN_PASSWORD}"
echo "================================================================"
echo "  提示: 如域名刚修改 DNS 解析，Caddy 会在解析生效后数秒内自动签好 HTTPS 证书。"
