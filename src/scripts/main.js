// 入口：读取构建时内联的产品数据，组装各模块。
// 首屏的轮播和产品卡片已经是静态 HTML，这里只挂交互，不再发起数据请求。
import { initBanner } from "./banner.js";
import { initCatalog } from "./catalog.js";
import { initLanguage } from "./language.js";
import { initNotice } from "./notice.js";
import { initDetail } from "./detail.js";

function readProducts() {
  const node = document.getElementById("products-data");
  if (!node) return [];
  try {
    return JSON.parse(node.textContent || "[]");
  } catch (error) {
    console.error("产品数据解析失败", error);
    return [];
  }
}

const detail = initDetail();
const catalog = initCatalog(document.querySelector("#catalog"), readProducts(), {
  onOpen: (id, card) => detail.open(id, card),
});
initLanguage({
  onChange: () => {
    catalog.refresh();
    detail.refresh();
  },
});
initBanner(document.querySelector("#bannerCarousel"));

// 进入页面即弹出价格说明
initNotice().show();
