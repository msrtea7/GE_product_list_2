// 活动轮播：幻灯片由 Astro 在构建时输出，这里只负责切换、按需加载和手势。
// 首屏只请求第一张；相邻图片在空闲时预热，点击/滑动时再加载其它图片。
const PREFETCH_DELAY = 900; // ms，首屏渲染完成后再预热相邻图片

export function initBanner(carousel) {
  if (!carousel) return;

  const slides = [...carousel.querySelectorAll(".banner-slide")];
  const count = slides.length;
  if (count === 0) return;

  const dots = [...carousel.querySelectorAll(".banner-dot")];
  const prev = carousel.querySelector("#bannerPrev");
  const next = carousel.querySelector("#bannerNext");
  let activeIndex = 0;
  let prefetchTimer = 0;

  function loadImage(slide) {
    const image = slide?.querySelector("img");
    if (!image || image.getAttribute("src")) return;
    const src = image.dataset.src;
    if (!src) return;
    image.src = src;
    image.removeAttribute("data-src");
  }

  // 预热当前页左右两张，翻页时基本不用等；比一次性下载全部活动图省流量。
  function prefetchNeighbours() {
    clearTimeout(prefetchTimer);
    prefetchTimer = window.setTimeout(() => {
      loadImage(slides[(activeIndex + 1) % count]);
      if (count > 2) loadImage(slides[(activeIndex - 1 + count) % count]);
    }, PREFETCH_DELAY);
  }

  function showSlide(index) {
    activeIndex = (index + count) % count;
    slides.forEach((slide, slideIndex) => {
      const active = slideIndex === activeIndex;
      slide.classList.toggle("is-active", active);
      slide.setAttribute("aria-hidden", String(!active));
      if (active) loadImage(slide);
    });
    dots.forEach((dot, dotIndex) => {
      dot.setAttribute("aria-current", String(dotIndex === activeIndex));
    });
    prefetchNeighbours();
  }

  for (const dot of dots) {
    dot.addEventListener("click", () => showSlide(Number(dot.dataset.index)));
  }
  prev?.addEventListener("click", () => showSlide(activeIndex - 1));
  next?.addEventListener("click", () => showSlide(activeIndex + 1));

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

  // 第一张已经在静态 HTML 里、并由 <link rel="preload"> 提前请求，这里只预热相邻图片。
  prefetchNeighbours();
}
