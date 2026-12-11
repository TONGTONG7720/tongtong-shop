param(
  [string]$ServerIp = "185.243.42.164",
  [int]$SshPort = 22,
  [string]$Domain = "tongtongshop.online",
  [string]$AdminEmail = "2386656255@qq.com",
  [bool]$SyncLocalSettings = $true
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$DeployDir = Join-Path $ProjectRoot "deploy"
$LocalSettingsFile = Join-Path $DeployDir ".local-settings.json"
$TmpExportScript = Join-Path $ProjectRoot "prisma\.export-settings.tmp.ts"
$ArchivePath = Join-Path $env:TEMP "ai-shop-deploy.tar.gz"

try {
  Write-Host "================================================================" -ForegroundColor Green
  Write-Host "  瞳瞳 super shop -> 一键部署上云 ($Domain / $ServerIp)" -ForegroundColor Green
  Write-Host "================================================================" -ForegroundColor Green

  if ($SyncLocalSettings) {
    Write-Host "[1/4] 正在读取本机已配置的自有经营码 / USDT / SMTP配置（强制关闭生产模拟支付）..." -ForegroundColor Cyan
    $ExportTs = @'
import "dotenv/config";
import fs from "node:fs";
import { prisma } from "../src/lib/prisma";

async function run() {
  const outPath = process.argv[2];
  const rows = await prisma.setting.findMany();
  const sanitized = rows.map((r) => ({
    key: r.key,
    value: r.key === "mockPay" ? { enabled: false } : r.value,
  }));
  if (!sanitized.some((r) => r.key === "mockPay")) {
    sanitized.push({ key: "mockPay", value: { enabled: false } });
  }
  fs.writeFileSync(outPath, JSON.stringify(sanitized, null, 2), "utf8");
}

run()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
'@
    [System.IO.File]::WriteAllText($TmpExportScript, $ExportTs, [System.Text.UTF8Encoding]::new($false))
    Push-Location $ProjectRoot
    try {
      & npx.cmd tsx $TmpExportScript $LocalSettingsFile
      if ($LASTEXITCODE -ne 0) {
        Write-Warning "未能从本机数据库导出配置，将仅使用云端默认生产配置继续部署。"
        if (Test-Path $LocalSettingsFile) { Remove-Item -Force $LocalSettingsFile }
      }
    } finally {
      Pop-Location
      if (Test-Path $TmpExportScript) { Remove-Item -Force $TmpExportScript }
    }
  } else {
    Write-Host "[1/4] 已跳过本机配置同步（SyncLocalSettings = false）。" -ForegroundColor DarkGray
  }

  Write-Host "[2/4] 正在打包项目源码（已自动排除 node_modules / .next / 本机 .env）..." -ForegroundColor Cyan
  if (Test-Path $ArchivePath) {
    Remove-Item -Force $ArchivePath
  }
  Push-Location $ProjectRoot
  try {
    & tar.exe -czf $ArchivePath `
      --exclude="node_modules" `
      --exclude=".next" `
      --exclude="dist" `
      --exclude=".git" `
      --exclude=".env" `
      --exclude=".env.local" `
      --exclude=".env.test" `
      --exclude=".env.production" `
      --exclude="coverage" `
      --exclude="test-results" `
      --exclude="playwright-report" `
      --exclude="*.tsbuildinfo" `
      --exclude="deploy/.env" `
      --exclude="deploy/*.tar.gz" `
      --exclude="prisma/*.tmp.ts" `
      .
    if ($LASTEXITCODE -ne 0) {
      throw "源码打包失败（tar.exe 返回退出码 $LASTEXITCODE）。"
    }
  } finally {
    Pop-Location
  }

  $SizeMb = [Math]::Round((Get-Item $ArchivePath).Length / 1MB, 2)
  Write-Host "      打包完成: $SizeMb MB" -ForegroundColor Gray

  Write-Host ""
  Write-Host "[3/4] 正在上传部署包到 root@${ServerIp}:${SshPort} ..." -ForegroundColor Cyan
  Write-Host "      请粘贴雨云服务器 root 密码并按回车（输入时屏幕不显示字符属正常现象）" -ForegroundColor Yellow
  & scp.exe -o StrictHostKeyChecking=accept-new -P $SshPort $ArchivePath "root@${ServerIp}:/opt/ai-shop.tar.gz"
  if ($LASTEXITCODE -ne 0) {
    throw "SCP 上传失败，请检查服务器公网 IP、端口及 root 密码是否正确。"
  }

  Write-Host ""
  Write-Host "[4/4] 正在连接服务器执行全自动部署（首次编译约需 3~5 分钟，请勿关闭窗口）..." -ForegroundColor Cyan
  Write-Host "      如再次提示密码，请再粘贴一次 root 密码并按回车" -ForegroundColor Yellow
  $RemoteCmd = "mkdir -p /opt/ai-shop && tar -xzf /opt/ai-shop.tar.gz -C /opt/ai-shop && sed -i 's/\r`$//' /opt/ai-shop/deploy/server-bootstrap.sh && chmod +x /opt/ai-shop/deploy/server-bootstrap.sh && TARGET_DOMAIN='$Domain' TARGET_ADMIN_EMAIL='$AdminEmail' bash /opt/ai-shop/deploy/server-bootstrap.sh"
  & ssh.exe -o StrictHostKeyChecking=accept-new -p $SshPort "root@${ServerIp}" $RemoteCmd
  if ($LASTEXITCODE -ne 0) {
    throw "云端初始化脚本执行异常，请查看上方日志提示。"
  }
} finally {
  if (Test-Path $TmpExportScript) { Remove-Item -Force $TmpExportScript -ErrorAction SilentlyContinue }
  if (Test-Path $LocalSettingsFile) { Remove-Item -Force $LocalSettingsFile -ErrorAction SilentlyContinue }
  if (Test-Path $ArchivePath) { Remove-Item -Force $ArchivePath -ErrorAction SilentlyContinue }
}
