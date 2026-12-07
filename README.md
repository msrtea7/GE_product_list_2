# 东歌森 · 产品目录

Astro 静态站点：构建时把轮播、产品卡片和样式全部输出成 HTML，浏览器只加载交互脚本。
没有运行时 JSON 请求，也没有“产品加载中”的空白期。

## 开发

```bash
npm install
npm run dev        # 或 ./serve.sh（默认 8000 端口，局域网可访问）
```

## 构建 / 预览

```bash
npm run build      # 输出 dist/，可直接部署到任意静态托管
npm run preview    # 构建并本地预览 dist/
```

## 目录

```
src/
  pages/index.astro        页面入口（组合组件、内联产品数据）
  layouts/BaseLayout.astro <head>、字体/首图 preload、全局样式
  components/              顶部品牌栏、活动轮播、产品区
  lib/cards.js             产品卡片模板（构建时与浏览器共用）
  lib/banner.js            活动图清单归一化
  scripts/                 浏览器端交互：轮播、筛选、搜索、语言切换
  styles/                  base / layout / banner / catalog / motion
  data/products.json       产品数据（构建时读取）
  data/banner.json         活动图清单（由 scripts/build-banner.mjs 生成）
public/                    原样发布的静态资源（图片、字体、图标）
scripts/build-banner.mjs   扫描 public/images/banner/ 生成轮播清单
```

## 新增活动图

把图片丢进 `public/images/banner/`，重启 `npm run dev`（`predev` 会自动刷新清单）。
需要在 `src/data/banner.json` 里补充 `alt` / `href` 时按图片文件名对应，重新生成不会覆盖。

## 加载策略

- 产品卡片、轮播、CSS 在构建时静态生成；`dist/index.html` 首屏即完整内容。
- 首张活动图 `<link rel="preload">` + `fetchpriority="high"`，其余图片切换时才加载，空闲时预热相邻图片。
- 产品图片全部 `loading="lazy"` + `decoding="async"`，首屏只请求可见区域。
- 字体 preload（`font-display: swap`），CSS 内联进 HTML，避免额外阻塞请求。

.
