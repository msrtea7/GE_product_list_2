// 全局共享的最小状态。各模块只读写这里，不互相持有对方的 DOM。
export const state = {
  language: "zh",
  products: [],
  activeCategory: null,
};
