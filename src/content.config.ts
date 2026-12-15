// 产品描述集合：中英文各一组，文件名 = products.json 里的 id，两组 id 必须一一对应。
// - products-zh/：中文说明（已人工审校的旧册 OCR 原文）
// - products-en/：英文说明（目前是 zh 的临时副本，待人工拆分/替换为英文）
// 内容尚未全部校对；册里没有的产品就是空文件（留白）。
//
// 这里刻意不定义必填 frontmatter —— 空文件（留白）也是合法条目，
// 是否已撰写靠正文长度判断，而不是靠校验失败。
import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";

const schema = z.object({
  // 出处标记，可选：例如 "GE p17" / "MX p71"
  source: z.string().optional(),
});

const productsZh = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/products-zh" }),
  schema,
});

const productsEn = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/products-en" }),
  schema,
});

export const collections = { "products-zh": productsZh, "products-en": productsEn };
