#!/usr/bin/env bash
# 本地 / 局域网开发预览（Astro dev server，带热更新）
#   ./serve.sh           # 默认 8000 端口，监听 0.0.0.0（同一 Wi-Fi 下手机可访问）
#   ./serve.sh 8080      # 指定端口
#   PORT=8080 ./serve.sh
set -euo pipefail

cd "$(dirname "$0")"

PORT="${1:-${PORT:-8000}}"

if [ ! -d node_modules ]; then
  echo "首次运行：安装依赖……"
  npm install
fi

echo "Astro dev server 启动中：http://localhost:${PORT}（Ctrl+C 结束）"
# npm run dev 会先执行 predev：扫描 public/images/banner/ 刷新活动图清单
exec npm run dev -- --port "$PORT"
