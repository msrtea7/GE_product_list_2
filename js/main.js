// 入口：组装各模块。
import { loadProducts } from "./data.js";
import { initBanner } from "./banner.js";
import { initCatalog } from "./catalog.js";
import { initLanguage } from "./language.js";

async function init() {
  // 活动图和产品数据互不依赖，并行加载
  const banner = initBanner(document.querySelector("#bannerCarousel"));

  const catalog = initCatalog(document.querySelector("#catalog"));
  initLanguage({ onChange: () => catalog.refresh() });

  try {
    const products = await loadProducts("data/products.json");
    catalog.setProducts(products);
  } catch (error) {
    console.error(error);
    catalog.showNotice(
      location.protocol === "file:"
        ? "通过 file:// 直接打开时浏览器不允许读取数据文件。请在项目根目录运行 ./serve.sh 后再访问 http://localhost:8000"
        : "产品数据加载失败（data/products.json）。请确认在项目根目录运行 ./serve.sh，并检查控制台报错。",
    );
  }

  await banner;
}

init().catch((error) => console.error(error));
