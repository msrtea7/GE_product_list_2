// 纯函数工具（不碰 DOM）。数据已由 Astro 在构建时注入，这里只负责匹配。
export function matchesQuery(product, query) {
  if (!query) return true;
  return Object.values(product).some((value) => String(value).toLocaleLowerCase().includes(query));
}
