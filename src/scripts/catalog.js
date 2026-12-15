// 产品区：品类筛选、搜索、横向翻页，以及语言切换后的文字刷新。
// 首屏卡片是 Astro 构建时输出的静态 HTML，这里不再请求数据、也不重绘首屏。
import { state } from "./state.js";
import { matchesQuery } from "./data.js";
import { cardHTML, formatPrice, productLabel } from "../lib/cards.js";

const ALL_KEY = "__all__"; // "全部" 按钮的 data-category 值
const PAGE_GAP_RATIO = 2; // 两页之间的空隙 = 2 × 卡片间距（类目边界，两侧各一段）
const SEARCH_DEBOUNCE = 120; // 连续输入时合并翻页，避免每敲一个字都重新排一次列表
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function initCatalog(root, initialProducts = [], { onOpen } = {}) {
  const searchInput = root.querySelector("#productSearch");
  const searchClear = root.querySelector("#searchClear");
  const categoryReel = root.querySelector("#categoryReel");
  const productStage = root.querySelector("#productStage");
  const productGrid = root.querySelector("#productGrid");
  let categoryKeys = [ALL_KEY]; // 类目顺序："全部" + 各品类，滑动切换按这个顺序
  let shown = []; // 页面上当前展示的产品列表，用来判断搜索/切换后列表是否真的变了
  let flip = null; // 进行中的横向翻页：{ key, products, scroll, outgoing, p, to }
  let tweenId = 0;
  let searchTimer = 0;

  /*
   * 滚动规则：
   * - 切换类目：不论当前在哪里，都把页面滚到列表起点（搜索栏位置），
   *   这样新类目总是从视口顶部开始显示。
   * - 搜索：输入和聚焦都不改变页面滚动位置。搜索栏吸顶时保持吸顶，
   *   banner 区域时也不动。
   * 列表起点是 #catalog 的文档坐标，列表很短时 CSS 已保证它一定可以滚到顶部。
   */
  function listStartY() {
    return root.getBoundingClientRect().top + window.scrollY;
  }

  // 输入后右侧出现 × 清空按钮；没有内容时隐藏
  function syncSearchClear() {
    searchClear.hidden = searchInput.value === "";
  }
  searchClear.addEventListener("click", () => {
    searchInput.value = "";
    syncSearchClear();
    searchInput.dispatchEvent(new Event("input")); // 触发与手动输入相同的筛选
    searchInput.focus({ preventScroll: true });
  });
  syncSearchClear();

  searchInput.addEventListener("input", () => {
    syncSearchClear();
    // 搜索结果变化时同样横向滑动过渡；列表没变则不动
    clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => {
      flipTo({ key: currentKey(), turn: 1, scroll: false, duration: 360 });
    }, SEARCH_DEBOUNCE);
  });

  // 点击搜索框任意位置都自己聚焦，并阻止浏览器为聚焦而滚动页面（移动端尤其明显）
  root.querySelector(".search-field").addEventListener("click", (event) => {
    if (event.target === searchInput) return;
    event.preventDefault();
    searchInput.focus({ preventScroll: true });
  });

  /*
   * iOS Safari：键盘弹出时系统会滚动布局视口，即使有 preventScroll 也可能发生；
   * 键盘收起后 visualViewport.offsetTop 也可能残留偏移，导致吸顶的搜索栏轻微飘动。
   * - 聚焦后短时间内把滚动位置锁在聚焦前的值；手指一触摸就解除，不干扰用户自己的滚动。
   * - 失焦后，如果视口仍有残留偏移，用 1px 滚动校准一次。
   */
  const IOS_FOCUS_LOCK_MS = 700;
  let lockedY = null;
  let lockTimer = null;

  searchInput.addEventListener("focus", () => {
    lockedY = window.scrollY;
    clearTimeout(lockTimer);
    lockTimer = setTimeout(() => {
      lockedY = null;
    }, IOS_FOCUS_LOCK_MS);
  });

  window.addEventListener(
    "scroll",
    () => {
      if (lockedY === null) return;
      if (window.scrollY !== lockedY) window.scrollTo(0, lockedY);
    },
    { passive: true },
  );

  document.addEventListener(
    "touchstart",
    () => {
      lockedY = null;
      clearTimeout(lockTimer);
    },
    { passive: true },
  );

  searchInput.addEventListener("blur", () => {
    lockedY = null;
    clearTimeout(lockTimer);
    // 等键盘收起动画结束后再校准
    setTimeout(() => {
      const vv = window.visualViewport;
      if (!vv || vv.offsetTop === 0) return;
      const y = window.scrollY;
      window.scrollTo(0, y + 1);
      window.scrollTo(0, y);
    }, 350);
  });

  // 品类按钮是构建时静态输出的，这里用事件委托统一处理点击
  categoryReel.addEventListener("click", (event) => {
    const chip = event.target.closest?.(".category-chip");
    if (!chip) return;
    const id = chip.dataset.category;
    // 点“全部”回到全部；再点已选中的品类也回到全部
    const key = id === ALL_KEY || currentKey() === id ? ALL_KEY : id;
    flipTo({ key, scroll: true, duration: 460 });
  });

  function currentKey() {
    return state.activeCategory ?? ALL_KEY;
  }

  function currentQuery() {
    return searchInput.value.trim().toLocaleLowerCase();
  }

  function productsFor(key, query) {
    const category = key === ALL_KEY ? null : key;
    return state.products.filter((product) => {
      if (category !== null && product.category !== category) return false;
      return matchesQuery(product, query);
    });
  }

  function sameList(a, b) {
    return a.length === b.length && a.every((product, index) => product === b[index]);
  }

  // 相邻类目的 key；没有相邻的（已到两端）返回 null
  function neighbourKey(direction) {
    const index = categoryKeys.indexOf(currentKey());
    const next = categoryKeys[index + direction];
    return next === undefined ? null : next;
  }

  // 类目栏跟随选中项滚动，只滚动自身，不带动页面
  function scrollChipIntoView() {
    const current = currentKey();
    const chip = [...categoryReel.querySelectorAll(".category-chip")].find(
      (button) => button.dataset.category === current,
    );
    if (!chip) return;
    const offset =
      chip.getBoundingClientRect().left -
      categoryReel.getBoundingClientRect().left +
      categoryReel.scrollLeft;
    const left = offset - (categoryReel.clientWidth - chip.offsetWidth) / 2;
    categoryReel.scrollTo({ left, behavior: reduceMotion.matches ? "auto" : "smooth" });
  }

  function updateCategorySelection() {
    const current = currentKey();
    for (const button of categoryReel.querySelectorAll(".category-chip")) {
      button.setAttribute("aria-pressed", String(button.dataset.category === current));
    }
  }

  function updateCategoryLabels() {
    for (const button of categoryReel.querySelectorAll(".category-chip")) {
      const label = state.language === "zh" ? button.dataset.zh : button.dataset.en;
      if (label) button.textContent = label;
    }
  }

  // ---- 横向翻页 ------------------------------------------------------------
  /*
   * 原理：旧列表挪进一个“旧页”网格，新列表渲染进原来的网格（“新页”），两页首尾排在同一格里。
   * 进度 p（0→1）驱动整页位移，位移距离 = 网格宽 + 两页之间的空隙：
   *   旧页：0 → 划出方向的反向一整页
   *   新页：从另一侧一整页 → 0
   * 手指拖动时 p 与手指位移 1:1 对应；松手后按距离和速度补完或回弹；点击/搜索则直接从 0 播到 1。
   *
   * 性能要点：位移直接写 element.style.transform（translate3d，px），不走 CSS 变量。
   * 每帧只有两个元素的内联样式变化，卡片子树不参与样式重算；translate3d + will-change
   * 让两个网格各自成为合成层，滑动只是图层位移，不需要重排重绘。
   */
  function setProgress(p) {
    if (!flip) return;
    flip.p = p;
    applyShift();
  }

  function applyShift() {
    const { p, turn, shift, outgoing } = flip;
    outgoing.style.transform = `translate3d(${-turn * p * shift}px, 0, 0)`;
    productGrid.style.transform = `translate3d(${turn * (1 - p) * shift}px, 0, 0)`;
  }

  function startFlip({ key, products, turn, scroll }) {
    const outgoing = productGrid.cloneNode(false);
    outgoing.removeAttribute("id");
    outgoing.removeAttribute("aria-live");
    outgoing.setAttribute("aria-hidden", "true");
    outgoing.classList.add("is-outgoing");
    outgoing.append(...productGrid.children);
    productStage.insertBefore(outgoing, productGrid);

    productGrid.innerHTML = products.map((product) => cardHTML(product, state.language)).join("");
    productGrid.classList.add("is-incoming");
    productStage.classList.add("is-sliding");
    /*
     * 两页之间的空隙 = 2 × 卡片间距：类目边界是“两组之间的空隙”，两边各让出一段 --space，
     * 而 --space 本身只是同类卡片之间的 gap。若只用 1×，边界缝隙和内部 gap 一样宽，
     * 拖动中看起来像网格继续下去，分不出来类目已经换了一组。
     * columnGap 取的是计算后的 px（--space 是 cqi，会随容器宽度变）。
     */
    const cardGap = Number.parseFloat(getComputedStyle(productGrid).columnGap) || 0;
    flip = {
      key,
      products,
      scroll,
      outgoing,
      p: 0,
      to: undefined,
      turn,
      shift: productStage.clientWidth + cardGap * PAGE_GAP_RATIO,
    };
    applyShift();
  }

  // 结束翻页。commit = true：新列表留在页面上并正式切换类目；false：撤回，恢复旧列表
  function finishFlip(commit) {
    if (!flip) return;
    cancelAnimationFrame(tweenId);
    const f = flip;
    flip = null;
    if (commit) {
      shown = f.products;
    } else {
      productGrid.replaceChildren(...f.outgoing.children);
    }
    f.outgoing.remove();
    productGrid.classList.remove("is-incoming");
    productStage.classList.remove("is-sliding");
    // 结束滑动就清掉内联位移，避免残留图层偏移
    productGrid.style.removeProperty("transform");
    if (commit && f.key !== currentKey()) {
      commitCategory(f.key, f.scroll);
    }
  }

  // 正式切换类目：更新选中态、类目栏位置，需要时把页面滚到列表起点
  function commitCategory(key, scroll) {
    state.activeCategory = key === ALL_KEY ? null : key;
    updateCategorySelection();
    scrollChipIntoView();
    if (scroll) window.scrollTo({ top: listStartY(), behavior: reduceMotion.matches ? "auto" : "smooth" });
  }

  function tweenTo(to, duration) {
    const f = flip;
    f.to = to;
    const from = f.p;
    const start = performance.now();
    const frame = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - t) ** 3;
      setProgress(from + (to - from) * eased);
      if (t < 1) {
        tweenId = requestAnimationFrame(frame);
      } else {
        finishFlip(to === 1);
      }
    };
    cancelAnimationFrame(tweenId);
    tweenId = requestAnimationFrame(frame);
  }

  // 统一入口：类目按钮、搜索、滑动松手后的自动播放都走这里。
  // 减少动效或列表没有变化时直接替换，不滑动。
  function flipTo({ key, turn, scroll = false, duration = 420 }) {
    if (flip) finishFlip(flip.to === 1);
    const from = currentKey();
    const direction = turn ?? (Math.sign(categoryKeys.indexOf(key) - categoryKeys.indexOf(from)) || 1);
    const products = productsFor(key, currentQuery());
    if (reduceMotion.matches || (key === from && sameList(products, shown))) {
      showList(products);
      if (key !== from) commitCategory(key, scroll);
      return;
    }
    startFlip({ key, products, turn: direction, scroll });
    tweenTo(1, duration);
  }

  // ---- 手势：横向拖动时整排跟着手指走 --------------------------------------
  const SWIPE_MIN_PX = 60; // 减少动效时，滑动超过该距离才切换
  const LOCK_PX = 8; // 移动超过该距离才判定手势方向
  const FLICK_VELOCITY = 0.5; // px/ms，快速甩动时即使没过半也会翻完
  let drag = null;
  let dragFrame = 0; // 一次拖动里的待执行帧（把一帧内的多次 pointermove 合并成一次样式写入）

  // 只在一帧里写一次位移：高刷新率屏幕上 pointermove 每帧可能触发多次
  function applyDrag() {
    dragFrame = 0;
    if (!drag || !drag.flipping || !flip) return;
    const travel = drag.dir > 0 ? -drag.dx : drag.dx; // 朝滑动方向的移动距离
    setProgress(clamp(travel / flip.shift, 0, 1)); // 1:1 跟随手指
  }

  function flushDrag() {
    if (!dragFrame) return;
    cancelAnimationFrame(dragFrame);
    applyDrag();
  }

  // 只认水平位移明显且大于纵向位移的手势；纵向滑动仍交给页面原生滚动（CSS 中 touch-action: pan-y）
  productStage.addEventListener("pointerdown", (event) => {
    // 双指缩放时第二根手指不参与翻页判断
    if (event.pointerType !== "touch" || !event.isPrimary) return;
    drag = null;
    if (flip) finishFlip(flip.to !== undefined ? flip.to === 1 : flip.p >= 0.5); // 动画中被触摸：立即落定
    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      lastX: event.clientX,
      lastT: event.timeStamp,
      velocity: 0,
      locked: false,
      flipping: false,
      dir: 0,
      dx: 0,
    };
    productStage.setPointerCapture(event.pointerId);
  });

  productStage.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;

    if (!drag.locked) {
      if (Math.hypot(dx, dy) < LOCK_PX) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.5) {
        drag = null; // 纵向手势：放弃，交给页面滚动
        return;
      }
      drag.locked = true;
      drag.dir = dx < 0 ? 1 : -1;
      const next = neighbourKey(drag.dir);
      // 减少动效或已到两端：不滑动，松手时再判断是否切换
      if (next === null || reduceMotion.matches) return;
      startFlip({ key: next, products: productsFor(next, currentQuery()), turn: drag.dir, scroll: true });
      drag.flipping = true;
    }

    if (!drag.flipping || !flip) return;
    drag.dx = dx;
    if (!dragFrame) dragFrame = requestAnimationFrame(applyDrag);

    const dt = Math.max(1, event.timeStamp - drag.lastT);
    const vx = (event.clientX - drag.lastX) / dt;
    drag.velocity = drag.velocity * 0.6 + (drag.dir > 0 ? -vx : vx) * 0.4;
    drag.lastX = event.clientX;
    drag.lastT = event.timeStamp;
  });

  productStage.addEventListener("pointerup", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    flushDrag(); // 把最后一帧的位移补上，再根据落点决定补完还是回弹
    const d = drag;
    drag = null;

    if (d.flipping && flip) {
      const p = flip.p;
      const commit = p >= 0.5 || (d.velocity > FLICK_VELOCITY && p > 0.08);
      const remaining = commit ? 1 - p : p;
      tweenTo(commit ? 1 : 0, 180 + 240 * remaining);
      return;
    }

    // 减少动效：没有拖动滑动，松手时按距离切换
    if (!d.locked) return;
    const dx = event.clientX - d.x;
    if (Math.abs(dx) < SWIPE_MIN_PX) return;
    const dir = dx < 0 ? 1 : -1;
    const next = neighbourKey(dir);
    if (next !== null) flipTo({ key: next, turn: dir, scroll: true });
  });

  productStage.addEventListener("pointercancel", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    if (dragFrame) {
      cancelAnimationFrame(dragFrame);
      dragFrame = 0;
    }
    const d = drag;
    drag = null;
    if (d.flipping && flip) tweenTo(0, 240); // 手势被系统接管（如开始纵向滚动）：回弹
  });

  // ---- 点击打开详情 -------------------------------------------------------
  /*
   * 与翻页手势共存：按下时记下卡片，抬起时位移 < TAP_SLOP_PX 才算点击；
   * 一旦移动到手势判定的距离，松手时就不打开。
   * 注意：touch 按下时 productStage 会 setPointerCapture，抬起事件的 target 变成 productStage，
   * 所以卡片必须在 pointerdown 时取，不能在 pointerup 时用 event.target 找。
   */
  const TAP_SLOP_PX = 8;
  let tap = null;

  productStage.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const card = event.target.closest?.(".product-card");
    tap = card && productGrid.contains(card)
      ? { id: event.pointerId, card, x: event.clientX, y: event.clientY, moved: false }
      : null;
  });

  productStage.addEventListener("pointermove", (event) => {
    if (!tap || event.pointerId !== tap.id || tap.moved) return;
    if (Math.hypot(event.clientX - tap.x, event.clientY - tap.y) >= TAP_SLOP_PX) tap.moved = true;
  });

  productStage.addEventListener("pointerup", (event) => {
    if (!tap || event.pointerId !== tap.id) return;
    const { card, moved } = tap;
    tap = null;
    if (!moved && card.isConnected) onOpen?.(card.dataset.id, card);
  });

  productStage.addEventListener("pointercancel", () => {
    tap = null;
  });

  // 键盘：卡片可聚焦（role=button），Enter / 空格打开
  productGrid.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const card = event.target.closest?.(".product-card");
    if (!card || !productGrid.contains(card)) return;
    event.preventDefault();
    onOpen?.(card.dataset.id, card);
  });

  // ---- 产品列表 -----------------------------------------------------------

  // 不带动画地显示一组产品
  function showList(products) {
    shown = products;
    productGrid.innerHTML = products.map((product) => cardHTML(product, state.language)).join("");
  }

  // 数据为空时的可见提示，而不是静默留白
  function showNotice(text) {
    finishFlip(false);
    const notice = document.createElement("p");
    notice.className = "catalog-notice";
    notice.textContent = text;
    productGrid.replaceChildren(notice);
    shown = [];
  }

  // ---- 初始化 / 对外接口 ---------------------------------------------------

  function setProducts(products) {
    state.products = Array.isArray(products) ? products : [];
    state.activeCategory = null;
    categoryKeys = [...categoryReel.querySelectorAll(".category-chip")].map(
      (chip) => chip.dataset.category,
    );
    // 首屏 HTML 已经是“全部”列表，顺序与数据一致，所以不需要重绘
    shown = state.products;
    updateCategorySelection();
    if (state.products.length === 0) showNotice("暂无产品数据。");
  }

  setProducts(initialProducts);

  return {
    // 语言切换后原地更新品类文字和产品文字，不重建图片节点
    refresh() {
      if (flip) finishFlip(flip.to === 1);
      updateCategoryLabels();
      updateCategorySelection();

      const byId = new Map(state.products.map((product) => [product.id, product]));
      for (const card of productGrid.querySelectorAll(".product-card")) {
        const product = byId.get(card.dataset.id);
        if (!product) continue;
        const name = card.querySelector(".product-name");
        if (name) name.textContent = productLabel(product, state.language);
        const price = card.querySelector(".product-price");
        if (price) price.textContent = `¥${formatPrice(product.trade_price, state.language)}`;
      }
    },
  };
}
