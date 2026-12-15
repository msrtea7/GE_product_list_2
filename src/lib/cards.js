// 产品卡片的唯一模板：Astro 构建时用它渲染首屏静态 HTML，
// 浏览器里翻页/筛选时也用同一份函数生成卡片，保证两边永远一致。

const BASE_URL = import.meta.env.BASE_URL.replace(/\/?$/, "/");

const ESCAPES = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (char) => ESCAPES[char]);
}

export function productName(product, language = "zh") {
  return language === "zh" ? product.name_zh : product.name_en || product.name_zh;
}

// "6*700ml" → "700ml"；"12*1000ml" → "1L"；"750ml" → "750ml"
export function volumeLabel(format = "") {
  const bottle = String(format).trim().split("*").pop();
  const match = bottle.match(/(\d+(?:\.\d+)?)\s*(ml|l)/i);
  if (!match) return "";
  const amount = Number(match[1]);
  const ml = match[2].toLowerCase() === "l" ? amount * 1000 : amount;
  return ml >= 1000 ? `${Number((ml / 1000).toFixed(2))}L` : `${Number(ml.toFixed(2))}ml`;
}

// 显示名：容量 · 名称（名称跟随语言）
export function productLabel(product, language = "zh") {
  const volume = volumeLabel(product.format);
  const name = productName(product, language) ?? "";
  return volume ? `${volume} · ${name}` : name;
}

export function formatPrice(value, language = "zh") {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return value;
  return new Intl.NumberFormat(language === "zh" ? "zh-CN" : "en-US", {
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * @param {object} product 一条产品数据
 * @param {"zh" | "en"} language
 */
export function cardHTML(product, language = "zh") {
  const name = escapeHTML(productLabel(product, language));
  const abv = String(product.abv ?? "").trim();
  const price = escapeHTML(`¥${formatPrice(product.trade_price, language)}`);

  return (
    `<article class="product-card" role="button" tabindex="0" data-id="${escapeHTML(product.id)}" data-category="${escapeHTML(product.category)}">` +
    `<div class="product-image-frame">` +
    `<img src="${BASE_URL}images/product/${escapeHTML(product.image)}" alt="${name}" width="1200" height="1200" loading="lazy" decoding="async" />` +
    `</div>` +
    `<div class="product-copy">` +
    `<p class="product-name">${name}</p>` +
    `<div class="product-meta">` +
    (abv ? `<p class="product-abv">${escapeHTML(abv)}%</p>` : "") +
    `<p class="product-price">${price}</p>` +
    `</div></div></article>`
  );
}
