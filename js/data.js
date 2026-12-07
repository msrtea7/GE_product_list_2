// 数据读取与纯函数工具（不碰 DOM）
import { state } from "./state.js";

export async function loadJSON(url, init) {
  const response = await fetch(url, init);
  if (!response.ok) throw new Error(`Could not load ${url} (${response.status})`);
  return response.json();
}

export function loadProducts(url) {
  return loadJSON(url);
}

export function productName(product) {
  return state.language === "zh" ? product.name_zh : product.name_en || product.name_zh;
}

export function formatPrice(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return value;
  return new Intl.NumberFormat(state.language === "zh" ? "zh-CN" : "en-US", {
    maximumFractionDigits: 2,
  }).format(amount);
}

export function matchesQuery(product, query) {
  if (!query) return true;
  return Object.values(product).some((value) => String(value).toLocaleLowerCase().includes(query));
}
