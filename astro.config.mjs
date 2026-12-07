import { defineConfig } from "astro/config";

export default defineConfig({
  // GitHub Pages：站点地址 + 子路径（仓库名）。本地 dev 不受影响。
  site: "https://msrtea7.github.io",
  base: "/GE_product_list_2",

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
