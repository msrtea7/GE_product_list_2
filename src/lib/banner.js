// 活动图清单的构建期处理：把 data/banner.json 里的各种写法统一成可用的图片地址。

const BASE_URL = import.meta.env.BASE_URL.replace(/\/?$/, "/");
const IMAGE_BASE = `${BASE_URL}images/banner/`;

function resolveSrc(value) {
  const src = value.trim();
  if (/^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(src)) return src; // 完整 URL / 协议相对
  if (src.startsWith("/")) return `${BASE_URL}${src.slice(1)}`; // 站内绝对路径 → 补 base 前缀
  if (src.startsWith("public/")) return `${BASE_URL}${src.slice("public/".length)}`; // 旧写法
  return src.includes("/") ? `${BASE_URL}${src}` : `${IMAGE_BASE}${src}`;
}

// 兼容两种写法：直接的数组，或 { source, slides: [...] }；字符串项按图片路径处理。
export function normalizeSlides(data) {
  const list = Array.isArray(data) ? data : data?.slides;
  if (!Array.isArray(list)) return [];

  return list
    .map((item) => (typeof item === "string" ? { src: item } : item))
    .filter((item) => item && typeof item.src === "string" && item.src.trim() !== "")
    .map((item) => ({
      src: resolveSrc(item.src),
      alt: item.alt ?? "",
      href: item.href ?? "",
    }));
}
