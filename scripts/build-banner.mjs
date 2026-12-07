#!/usr/bin/env node
/*
 * 扫描 public/images/banner/，生成活动轮播清单 data/banner.json
 *
 *   node scripts/build-banner.mjs
 *
 * 规则：
 * - 只收图片扩展名（webp / png / jpg / avif / gif / svg），忽略隐藏文件（.DS_Store 等）。
 * - 按文件名自然排序（example_2 在 example_10 之前），即页面上的播放顺序。
 * - 你在 data/banner.json 里补的 alt / href 会按图片路径保留，不会被覆盖。
 * - 内容没变化时不写文件，避免 git 里出现无意义的改动。
 */
import { readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = "public/images/banner";
const TARGET = "data/banner.json";
const EXTENSIONS = new Set([".webp", ".png", ".jpg", ".jpeg", ".avif", ".gif", ".svg"]);

async function listImages() {
  let entries;
  try {
    entries = await readdir(path.join(ROOT, SOURCE), { withFileTypes: true });
  } catch {
    throw new Error(`找不到图片目录 ${SOURCE}`);
  }

  return entries
    .filter((entry) => entry.isFile() && !entry.name.startsWith("."))
    .filter((entry) => EXTENSIONS.has(path.extname(entry.name).toLowerCase()))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, "zh-Hans-CN", { numeric: true, sensitivity: "base" }));
}

async function readExistingSlides() {
  try {
    const data = JSON.parse(await readFile(path.join(ROOT, TARGET), "utf8"));
    const slides = Array.isArray(data) ? data : data.slides;
    return Array.isArray(slides) ? slides : null;
  } catch {
    return null;
  }
}

const names = await listImages();
const existing = await readExistingSlides();

// 手动在 data/banner.json 里补的 alt / href 保留下来（按图片路径对应）
const extras = new Map(
  (existing ?? [])
    .filter((slide) => slide && typeof slide.src === "string")
    .map((slide) => [slide.src, { alt: slide.alt ?? "", href: slide.href ?? "" }]),
);

const slides = names.map((name) => {
  const src = `${SOURCE}/${name}`;
  const extra = extras.get(src) ?? { alt: "", href: "" };
  return extra.href ? { src, alt: extra.alt, href: extra.href } : { src, alt: extra.alt };
});
if (existing && JSON.stringify(existing) === JSON.stringify(slides)) {
  console.log(`banner 清单无变化（${slides.length} 张）`);
  process.exit(0);
}

const manifest = { source: SOURCE, slides };
await mkdir(path.join(ROOT, "data"), { recursive: true });
await writeFile(path.join(ROOT, TARGET), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
console.log(`banner 清单已更新：${TARGET}（${slides.length} 张）`);
for (const name of names) console.log(`  · ${name}`);
