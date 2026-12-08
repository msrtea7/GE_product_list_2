import { defineConfig } from "astro/config";

// 部署子路径。大多数静态托管（EdgeOne Pages / Cloudflare Pages / Vercel 等）发布在根路径，
// 直接用默认 "/"；GitHub Pages 发布在仓库子路径时，通过环境变量覆盖，例如：
//   BASE_PATH=/GE_product_list_2
export default defineConfig({
  site: "https://msrtea7.github.io",
  base: process.env.BASE_PATH || "/",

  // 纯静态输出：`npm run build` 生成 dist/，可直接丢到任意静态托管
  output: "static",
  compressHTML: true,
  build: {
    // 样式总量很小，全部内联进 HTML，省掉一次阻塞渲染的请求
    inlineStylesheets: "always",
  },
  // 局域网调试：npm run dev 时手机/其他设备可直接访问
  server: {
    host: true,
  },
  devToolbar: {
    enabled: false,
  },
});
