// 顶部语言切换：标题、无障碍标签、按钮动效
import { state } from "./state.js";

export function initLanguage({ onChange } = {}) {
  const toggle = document.querySelector("#languageToggle");
  const label = document.querySelector("#languageLabel");
  const brandTitle = document.querySelector("#brandTitle");
  const brandLockup = document.querySelector("#brandLockup");
  if (!toggle || !label || !brandTitle || !brandLockup) return;

  const icon = toggle.querySelector("img");

  function applyLanguage() {
    const isChinese = state.language === "zh";
    const brandTitleText = isChinese ? "东歌森" : "Gotham East";
    const tabTitle = isChinese ? "东歌森报价单" : "Gotham East Price List";
    const toggleText = isChinese ? "切换为英文" : "Switch to Chinese";

    document.documentElement.lang = isChinese ? "zh-CN" : "en";
    document.title = tabTitle;
    brandTitle.textContent = brandTitleText;
    brandLockup.setAttribute("aria-label", brandTitleText);
    toggle.setAttribute("aria-label", toggleText);
    toggle.setAttribute("aria-pressed", String(!isChinese));
    label.textContent = toggleText;
  }

  toggle.addEventListener("click", () => {
    state.language = state.language === "zh" ? "en" : "zh";
    applyLanguage();
    onChange?.();
    toggle.classList.remove("is-animating");
    void toggle.offsetWidth; // 强制重排，保证连续点击时动画能重新播放
    toggle.classList.add("is-animating");
  });

  icon?.addEventListener("animationend", () => {
    toggle.classList.remove("is-animating");
  });
}
