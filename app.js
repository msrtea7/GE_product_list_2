const productGrid = document.querySelector("#productGrid");
const searchInput = document.querySelector("#productSearch");
const categoryReel = document.querySelector("#categoryReel");
const languageToggle = document.querySelector("#languageToggle");
const languageLabel = document.querySelector("#languageLabel");
const brandTitle = document.querySelector("#brandTitle");
const brandLockup = document.querySelector("#brandLockup");
let products = [];
let categories = [];
let activeCategory = null;
let language = "zh";

function productName(product) {
  return language === "zh" ? product.name_zh : (product.name_en || product.name_zh);
}

function buildCategories() {
  const unique = new Map();
  for (const product of products) {
    if (!unique.has(product.category)) {
      unique.set(product.category, {
        id: product.category,
        zh: product.category_zh,
        en: product.category,
      });
    }
  }
  categories = [...unique.values()];
  categoryReel.replaceChildren();

  for (const category of categories) {
    const button = document.createElement("button");
    button.className = "category-chip";
    button.type = "button";
    button.dataset.category = category.id;
    button.setAttribute("aria-pressed", String(activeCategory === category.id));
    button.textContent = language === "zh" ? category.zh : category.en;
    button.addEventListener("click", () => {
      activeCategory = activeCategory === category.id ? null : category.id;
      updateCategorySelection();
      renderProducts();
    });
    categoryReel.append(button);
  }
}

function updateCategorySelection() {
  for (const button of categoryReel.querySelectorAll(".category-chip")) {
    button.setAttribute("aria-pressed", String(button.dataset.category === activeCategory));
  }
}

function formatPrice(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return value;
  return new Intl.NumberFormat(language === "zh" ? "zh-CN" : "en-US", {
    maximumFractionDigits: 2,
  }).format(amount);
}

function renderProducts() {
  const query = searchInput.value.trim().toLocaleLowerCase();
  const visibleProducts = products.filter((product) => {
    if (activeCategory !== null && product.category !== activeCategory) return false;
    if (!query) return true;
    return Object.values(product).some((value) => String(value).toLocaleLowerCase().includes(query));
  });

  const cards = document.createDocumentFragment();
  for (const product of visibleProducts) {
    const card = document.createElement("article");
    card.className = "product-card";

    const imageFrame = document.createElement("div");
    imageFrame.className = "product-image-frame";
    const image = document.createElement("img");
    image.src = `public/images/product/${product.image}`;
    image.alt = productName(product);
    image.loading = "lazy";
    image.decoding = "async";
    imageFrame.append(image);

    const copyBlock = document.createElement("div");
    copyBlock.className = "product-copy";
    const name = document.createElement("p");
    name.className = "product-name";
    name.textContent = productName(product);

    const price = document.createElement("p");
    price.className = "product-price";
    price.textContent = `¥${formatPrice(product.trade_price)}`;

    copyBlock.append(name, price);
    card.append(imageFrame, copyBlock);
    cards.append(card);
  }
  productGrid.replaceChildren(cards);
}

function updateLanguage() {
  const isChinese = language === "zh";
  const title = isChinese ? "东歌森" : "Gotham East";
  document.documentElement.lang = isChinese ? "zh-CN" : "en";
  document.title = title;
  brandTitle.textContent = title;
  brandLockup.setAttribute("aria-label", title);
  languageToggle.setAttribute("aria-label", isChinese ? "切换为英文" : "Switch to Chinese");
  languageToggle.setAttribute("aria-pressed", String(!isChinese));
  languageLabel.textContent = isChinese ? "切换为英文" : "Switch to Chinese";
  buildCategories();
  renderProducts();
}

languageToggle.addEventListener("click", () => {
  language = language === "zh" ? "en" : "zh";
  updateLanguage();
  languageToggle.classList.remove("is-animating");
  void languageToggle.offsetWidth;
  languageToggle.classList.add("is-animating");
});

languageToggle.addEventListener("animationend", (event) => {
  if (event.target === languageToggle.querySelector("img")) {
    languageToggle.classList.remove("is-animating");
  }
});

searchInput.addEventListener("input", renderProducts);

/*
 * 滚动协作（两段式）：
 * 1) 页面模式：产品区不是滚动容器，鼠标在产品区滚动 = 整页滚动。
 * 2) 吸顶模式：search + 类型栏贴住视口顶部后（banner 已完全不可见），
 *    产品区拿到固定高度 + 独立滚动，页面滚动停在此处。
 * 3) 反向：产品区先滚回自己顶部，再把手势交还给页面，从而能回到最初的顶部。
 */
function setupCatalogScrolling() {
  const catalog = document.querySelector("#catalog");
  const controls = catalog.querySelector(".catalog-controls");
  const root = document.documentElement;
  // 吸顶后允许的“宽容度”：页面因视口高度误差被夹住时不至于反复抖动
  const releaseSlack = 12;
  let pinned = false;
  let frame = 0;
  let touching = false;

  function measure() {
    const offset = controls.getBoundingClientRect().height + (parseFloat(getComputedStyle(catalog).rowGap) || 0);
    root.style.setProperty("--catalog-pinned-height", `${Math.max(0, Math.round(root.clientHeight - offset))}px`);
  }

  function gridScrollLimit() {
    return Math.max(0, productGrid.scrollHeight - productGrid.clientHeight);
  }

  function pin() {
    if (pinned) return;
    pinned = true;
    measure();
    document.body.classList.add("is-catalog-pinned");
    // 立即应用吸顶布局，同一次滚动手势里就能把剩余位移交给产品区
    void productGrid.offsetHeight;
  }

  function release() {
    if (!pinned) return;
    pinned = false;
    document.body.classList.remove("is-catalog-pinned");
    if (productGrid.scrollTop !== 0) productGrid.scrollTop = 0;
  }

  function sync() {
    frame = 0;
    const catalogTop = catalog.getBoundingClientRect().top;
    if (!pinned) {
      if (catalogTop <= 0) pin();
      return;
    }
    if (catalogTop > releaseSlack && productGrid.scrollTop <= 0 && !touching) release();
  }

  function scheduleSync() {
    if (frame) return;
    frame = requestAnimationFrame(sync);
  }

  function wheelDelta(event) {
    if (event.deltaMode === 1) return event.deltaY * 16;
    if (event.deltaMode === 2) return event.deltaY * root.clientHeight;
    return event.deltaY;
  }

  catalog.addEventListener(
    "wheel",
    (event) => {
      if (event.ctrlKey || event.deltaY === 0) return;
      // 横向为主的滚轮（类型栏横滑）交回浏览器
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      const delta = wheelDelta(event);
      if (!delta) return;

      if (!pinned) {
        // 页面模式：滚不到吸顶位置前全部交给浏览器（鼠标落在产品区也仍然是整页滚）
        if (delta < 0) return;
        const distanceToPin = catalog.getBoundingClientRect().top;
        if (distanceToPin > 0 && delta <= distanceToPin) return;
        // 本次手势刚好跨过吸顶位置：补齐剩下的页面位移，余下的立刻转给产品区
        event.preventDefault();
        if (distanceToPin > 0) window.scrollBy(0, distanceToPin);
        // 页面自身高度不够（结果很少时）就停在页面模式，不强行吸顶
        if (catalog.getBoundingClientRect().top > 0.5) return;
        pin();
        const rest = delta - Math.max(0, distanceToPin);
        if (rest > 0) productGrid.scrollTop = Math.min(gridScrollLimit(), productGrid.scrollTop + rest);
        return;
      }

      if (delta > 0) {
        // 向下：产品区自己滚到底，滚不动了才交回页面
        if (productGrid.scrollTop < gridScrollLimit() - 0.5) {
          event.preventDefault();
          productGrid.scrollTop = Math.min(gridScrollLimit(), productGrid.scrollTop + delta);
        }
        return;
      }

      // 向上：产品区内部先滚回顶部，剩下的位移交给整页，于是能回到最初的顶部
      event.preventDefault();
      const consumed = Math.min(-delta, productGrid.scrollTop);
      if (consumed > 0) productGrid.scrollTop -= consumed;
      const rest = -delta - consumed;
      if (rest > 0) {
        window.scrollBy(0, -rest);
        sync();
      }
    },
    { passive: false },
  );

  if ("ResizeObserver" in window) {
    new ResizeObserver(() => {
      if (pinned) measure();
    }).observe(controls);
  }

  window.addEventListener("scroll", scheduleSync, { passive: true });
  // 触屏上手势进行中不改布局，松手后再退出吸顶模式，避免原生滚动被打断
  window.addEventListener(
    "touchstart",
    () => {
      touching = true;
    },
    { passive: true },
  );
  for (const type of ["touchend", "touchcancel"]) {
    window.addEventListener(
      type,
      () => {
        touching = false;
        scheduleSync();
      },
      { passive: true },
    );
  }
  window.addEventListener("resize", () => {
    if (pinned) measure();
    scheduleSync();
  });
  scheduleSync();
}

function setupCarousel() {
  const carousel = document.querySelector("#bannerCarousel");
  const slides = [...carousel.querySelectorAll(".banner-slide")];
  const dots = document.querySelector("#bannerDots");
  let activeIndex = 0;

  function showSlide(index) {
    activeIndex = (index + slides.length) % slides.length;
    slides.forEach((slide, slideIndex) => {
      const active = slideIndex === activeIndex;
      slide.classList.toggle("is-active", active);
      slide.setAttribute("aria-hidden", String(!active));
      dots.children[slideIndex].setAttribute("aria-current", String(active));
    });
  }

  slides.forEach((_, index) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "banner-dot";
    dot.setAttribute("aria-label", String(index + 1));
    dot.setAttribute("aria-current", String(index === activeIndex));
    dot.addEventListener("click", () => showSlide(index));
    dots.append(dot);
  });

  document.querySelector("#bannerPrev").addEventListener("click", () => showSlide(activeIndex - 1));
  document.querySelector("#bannerNext").addEventListener("click", () => showSlide(activeIndex + 1));

  let touchStartX = null;
  carousel.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch") touchStartX = event.clientX;
  });
  carousel.addEventListener("pointerup", (event) => {
    if (touchStartX === null) return;
    const distance = event.clientX - touchStartX;
    if (Math.abs(distance) > 48) showSlide(activeIndex + (distance < 0 ? 1 : -1));
    touchStartX = null;
  });
  carousel.addEventListener("pointercancel", () => {
    touchStartX = null;
  });
}

async function init() {
  setupCatalogScrolling();
  const response = await fetch("products.json");
  if (!response.ok) throw new Error(`Could not load products (${response.status})`);
  products = await response.json();
  buildCategories();
  renderProducts();
  setupCarousel();
}

init().catch((error) => console.error(error));
