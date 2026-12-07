#!/usr/bin/env bash
# 本地 / 局域网静态预览
#   ./serve.sh           # 默认 8000 端口，0.0.0.0 监听（同一 Wi-Fi 下手机可访问）
#   ./serve.sh 8080      # 指定端口
#   PORT=8080 ./serve.sh
set -euo pipefail

cd "$(dirname "$0")"

PORT="${1:-${PORT:-8000}}"
HOST="${HOST:-0.0.0.0}"

lan_ip() {
  # macOS：优先无线/有线网卡
  for iface in en0 en1 en2; do
    ip="$(ipconfig getifaddr "$iface" 2>/dev/null || true)"
    if [ -n "$ip" ]; then
      printf '%s' "$ip"
      return 0
    fi
  done
  # 兜底（Linux 等）
  hostname -I 2>/dev/null | awk '{print $1}'
}

IP="$(lan_ip || true)"

# 扫描 public/images/banner/，刷新活动轮播清单 data/banner.json
if command -v node >/dev/null 2>&1; then
  node scripts/build-banner.mjs || echo "警告：活动图清单生成失败，继续使用现有的 data/banner.json"
else
  echo "提示：未找到 node，跳过活动图清单生成（新增 banner 图片后请手动运行 node scripts/build-banner.mjs）"
fi

echo "服务目录: $PWD"
echo "  本机:  http://localhost:${PORT}"
if [ -n "$IP" ]; then
  echo "  局域网: http://${IP}:${PORT}   (手机/其他设备与电脑同一 Wi-Fi 即可打开)"
else
  echo "  局域网: 未检测到局域网 IP，可用 ifconfig / ipconfig getifaddr en0 查看"
fi
echo "  监听:  ${HOST}:${PORT}   (Ctrl+C 结束)"
echo

exec python3 -m http.server "$PORT" --bind "$HOST"
