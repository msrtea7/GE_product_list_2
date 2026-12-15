// 产品详情浮层：点卡片 → 按当前语言懒加载该产品的说明片段 → 原生 <dialog> 展示。
// 首屏不含任何说明正文；同一产品同一语言只请求一次（内存缓存）。
import { state } from "./state.js";
import { escapeHTML, formatPrice, productName, volumeLabel } from "../lib/cards.js";

const BASE_URL = import.meta.env.BASE_URL.replace(/\/?$/, "/");
const OPEN_GUARD_MS = 400; // 打开后短时间内忽略背景点击，避免抬手产生的 click 立即关掉浮层
const TEXT = {
  zh: { volume: "容量", abv: "酒精度", price: "指导售价", close: "关闭" },
  en: { volume: "Volume", abv: "ABV", price: "Guide price", close: "Close" },
};

export function initDetail() {
  const dialog = document.getElementById("productDetail");
  if (!dialog) return { open() {}, refresh() {} };
  const nameEl = dialog.querySelector(".detail-name");
  const specsEl = dialog.querySelector(".detail-specs");
  const bodyEl = dialog.querySelector(".detail-body");
  const closeButton = dialog.querySelector(".detail-close");

  const cache = new Map(); // "zh/<id>" → html 片段
  let product = null; // 当前展示的产品
  let returnTo = null; // 关闭后把焦点还给来源卡片
  let token = 0; // 每次打开 / 切换语言 / 关闭时递增，丢弃过期的加载结果
  let openedAt = 0;
  let savedY = 0;
  let locked = false;

  async function loadBody(lang, id) {
    const key = `${lang}/${id}`;
    if (cache.has(key)) return cache.get(key);
    const response = await fetch(`${BASE_URL}descriptions/${lang}/${id}/`);
    if (!response.ok) return ""; // 失败不缓存，下次点击会重试
    // .astro 路由会自动在片段前加 <!DOCTYPE html>，插入 DOM 前去掉
    const html = (await response.text()).replace(/^\s*<!doctype[^>]*>/i, "").trim();
    cache.set(key, html);
    return html;
  }

  function renderHead(lang) {
    const t = TEXT[lang];
    dialog.lang = lang === "zh" ? "zh-CN" : "en";
    nameEl.textContent = productName(product, lang) ?? "";
    closeButton.setAttribute("aria-label", t.close);

    const abv = String(product.abv ?? "").trim();
    const rows = [
      [t.volume, volumeLabel(product.format)],
      [t.abv, abv ? `${abv}%` : ""],
      [t.price, `¥${formatPrice(product.trade_price, lang)}`],
    ];
    specsEl.innerHTML = rows
      .filter(([, value]) => value)
      .map(([label, value]) => `<div><dt>${escapeHTML(label)}</dt><dd>${escapeHTML(value)}</dd></div>`)
      .join("");
  }

  async function fillBody(lang) {
    const my = ++token;
    bodyEl.innerHTML = "";
    let html = "";
    try {
      html = await loadBody(lang, product.id);
    } catch {
      html = ""; // 网络错误：只显示规格外壳
    }
    if (my !== token) return; // 已经切换到别的产品或语言
    bodyEl.innerHTML = html;
  }

  // 锁住背后页面：iOS Safari 上 overscroll-behavior 无法阻止背景滚动，只能把 body 固定住
  function lockScroll() {
    savedY = window.scrollY;
    Object.assign(document.body.style, {
      position: "fixed",
      top: `${-savedY}px`,
      inlineSize: "100%",
    });
    locked = true;
  }

  function unlockScroll() {
    if (!locked) return;
    locked = false;
    Object.assign(document.body.style, { position: "", top: "", inlineSize: "" });
    window.scrollTo(0, savedY);
  }

  function open(id, card) {
    const found = state.products.find((item) => item.id === id);
    if (!found) return;
    product = found;
    returnTo = card ?? null;
    renderHead(state.language);
    if (!dialog.open) {
      lockScroll();
      dialog.showModal();
    }
    openedAt = performance.now();
    fillBody(state.language);
  }

  // 语言切换时，如果浮层正开着，就原地换成另一种语言
  function refresh() {
    if (!dialog.open || !product) return;
    renderHead(state.language);
    fillBody(state.language);
  }

  closeButton.addEventListener("click", () => dialog.close());

  // 点击遮罩关闭；面板内部的点击不关闭（<dialog> 的内边界就是面板本身）
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    if (performance.now() - openedAt < OPEN_GUARD_MS) return;
    const r = dialog.getBoundingClientRect();
    const inside =
      event.clientX >= r.left && event.clientX <= r.right && event.clientY >= r.top && event.clientY <= r.bottom;
    if (!inside) dialog.close();
  });

  // Esc、关闭按钮、遮罩点击都会走到这里
  dialog.addEventListener("close", () => {
    token++; // 取消未完成的加载
    unlockScroll();
    const back = returnTo;
    returnTo = null;
    product = null;
    bodyEl.innerHTML = "";
    back?.focus({ preventScroll: true });
  });

  return { open, refresh };
}
