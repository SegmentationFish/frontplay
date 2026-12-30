#!/usr/bin/env node
/**
 * 扫描 games/<slug>/meta.json 与 index.html，生成 games/manifest.json。
 * 主页在运行时读取这份清单；新增游戏只需添加目录并重新运行本脚本。
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const gamesDir = path.join(root, 'games');
const manifestPath = path.join(gamesDir, 'manifest.json');

const REQUIRED = ['slug', 'title', 'titleEn', 'tagline', 'taglineEn', 'category', 'categoryEn', 'icon'];
const errors = [];
const entries = [];

const dirents = await readdir(gamesDir, { withFileTypes: true });
for (const dirent of dirents) {
  if (!dirent.isDirectory()) continue;
  const dirName = dirent.name;
  const dirPath = path.join(gamesDir, dirName);
  const metaPath = path.join(dirPath, 'meta.json');
  const indexPath = path.join(dirPath, 'index.html');

  if (!existsSync(metaPath)) {
    errors.push(`${dirName}: 缺少 meta.json`);
    continue;
  }
  if (!existsSync(indexPath)) {
    errors.push(`${dirName}: 缺少 index.html`);
    continue;
  }

  let meta;
  try {
    meta = JSON.parse(await readFile(metaPath, 'utf8'));
  } catch (err) {
    errors.push(`${dirName}: meta.json 不是合法 JSON（${err.message}）`);
    continue;
  }

  const missing = REQUIRED.filter((key) => !meta[key]);
  if (missing.length) {
    errors.push(`${dirName}: meta.json 缺少字段 ${missing.join(', ')}`);
    continue;
  }
  if (meta.slug !== dirName) {
    errors.push(`${dirName}: slug "${meta.slug}" 与目录名不一致`);
    continue;
  }

  entries.push({
    slug: meta.slug,
    title: meta.title,
    titleEn: meta.titleEn,
    tagline: meta.tagline,
    taglineEn: meta.taglineEn,
    category: meta.category,
    categoryEn: meta.categoryEn,
    difficulty: meta.difficulty || '',
    difficultyEn: meta.difficultyEn || meta.difficulty || '',
    tags: Array.isArray(meta.tags) ? meta.tags : [],
    tagsEn: Array.isArray(meta.tagsEn) ? meta.tagsEn : Array.isArray(meta.tags) ? meta.tags : [],
    icon: meta.icon,
    added: meta.added || '',
    version: meta.version || '1.0.0',
    ...(meta.best ? { best: meta.best } : {}),
    path: `games/${dirName}/`
  });
}

entries.sort(
  (a, b) => (b.added || '').localeCompare(a.added || '') || a.title.localeCompare(b.title, 'zh-Hans-CN')
);

const manifest = {
  schema: 1,
  generatedAt: new Date().toISOString(),
  games: entries
};

await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

if (errors.length) {
  console.error(`清单生成完成，但有 ${errors.length} 个问题：`);
  for (const line of errors) console.error(`  - ${line}`);
  process.exitCode = 1;
} else {
  console.log(`已生成 games/manifest.json，共 ${entries.length} 款游戏：${entries.map((g) => g.slug).join('、')}`);
}
