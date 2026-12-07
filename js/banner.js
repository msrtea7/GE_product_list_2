// 活动轮播：按 data/banner.json 渲染幻灯片，再挂箭头、圆点、触屏左右滑动。
//
// 清单由 scripts/build-banner.mjs 扫描 public/images/banner/ 生成，serve.sh 每次启动都会重新扫描。
// 所以新增图片只需要丢进该目录，重启 ./serve.sh 即可（或手动跑 node scripts/build-banner.mjs）。
// 幻灯片字段：{ src: 图片路径, alt?: 描述文字, href?: 点击跳转链接 }

const IMAGE_BASE = "public/images/banner/";

export async function initBanner(carousel, { url = "data/banner.json" } = {}) {
  const track = carousel.querySelector(".banner-track");
  const dots = carousel.querySelector("#bannerDots");
  const prev = carousel.querySelector("#bannerPrev");
  const next = carousel.querySelector("#bannerNext");

  let slides = [];
  try {
    slides = normalizeSlides(await loadManifest(url));
  } catch (error) {
    console.error(error);
  }

  if (slides.length === 0) {
    renderNotice(track, carousel);
    return;
  }

  renderSlides(track, slides);
  carousel.dataset.slideCount = String(slides.length);
  // 只有一张图时不显示箭头和圆点
  const single = slides.length < 2;
  prev.hidden = single;
  next.hidden = single;

  initControls(carousel, track, dots, prev, next, slides.length);
}

async function loadManifest(url) {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`无法读取活动图清单 ${url}（${response.status}）。请在项目根目录运行 ./serve.sh。`);
  }
  return response.json();
}

// 兼容两种写法：直接的数组，或 { source, slides: [...] }；字符串项按图片路径处理。
function normalizeSlides(data) {
  const list = Array.isArray(data) ? data : data?.slides;
  if (!Array.isArray(list)) return [];

  return list
    .map((item) => (typeof item === "string" ? { src: item } : item))
    .filter((item) => item && typeof item.src === "string" && item.src !== "")
    .map((item) => ({
      src: /^(?:[a-z]+:)?\/\//i.test(item.src) || item.src.startsWith("/") || item.src.includes("/")
        ? item.src
        : `${IMAGE_BASE}${item.src}`,
      alt: item.alt ?? "",
      href: item.href ?? "",
    }));
}

function renderSlides(track, slides) {
  const fragment = document.createDocumentFragment();

  slides.forEach((slide, index) => {
    const wrapper = document.createElement("div");
    wrapper.className = index === 0 ? "banner-slide is-active" : "banner-slide";
    wrapper.setAttribute("aria-hidden", String(index !== 0));
    if (slides.length > 1) wrapper.setAttribute("aria-roledescription", "slide");

    const image = document.createElement("img");
    image.src = slide.src;
    image.alt = slide.alt;
    image.draggable = false;
    image.decoding = "async";
    image.loading = index === 0 ? "eager" : "lazy";
    if (index === 0) image.fetchPriority = "high";

    if (slide.href) {
      const link = document.createElement("a");
      link.className = "banner-link";
      link.href = slide.href;
      if (/^https?:/i.test(slide.href)) {
        link.target = "_blank";
        link.rel = "noopener noreferrer";
      }
      link.append(image);
      wrapper.append(link);
    } else {
      wrapper.append(image);
    }

    fragment.append(wrapper);
  });

  track.replaceChildren(fragment);
}

function renderNotice(track, carousel) {
  carousel.querySelector(".banner-controls")?.remove();
  const notice = document.createElement("p");
  notice.className = "banner-notice";
  notice.textContent = "活动图片加载失败：未读到 data/banner.json。请在项目根目录运行 ./serve.sh（会重新扫描 public/images/banner/）。";
  track.replaceChildren(notice);
}

function initControls(carousel, track, dots, prev, next, count) {
  const slides = [...track.querySelectorAll(".banner-slide")];
  let activeIndex = 0;

  function showSlide(index) {
    activeIndex = (index + count) % count;
    slides.forEach((slide, slideIndex) => {
      const active = slideIndex === activeIndex;
      slide.classList.toggle("is-active", active);
      slide.setAttribute("aria-hidden", String(!active));
    });
    for (const dot of dots.children) {
      dot.setAttribute("aria-current", String(Number(dot.dataset.index) === activeIndex));
    }
  }

  for (let index = 0; index < count; index += 1) {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "banner-dot";
    dot.dataset.index = String(index);
    dot.setAttribute("aria-label", String(index + 1));
    dot.setAttribute("aria-current", String(index === activeIndex));
    dot.addEventListener("click", () => showSlide(index));
    dots.append(dot);
  }

  prev.addEventListener("click", () => showSlide(activeIndex - 1));
  next.addEventListener("click", () => showSlide(activeIndex + 1));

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
