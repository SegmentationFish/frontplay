#!/usr/bin/env node
/**
 * 静态校验：清单与目录一致、页面引用的本地资源存在、脚本语法由 node --check 另行检查。
 */
import { readdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const gamesDir = path.join(root, 'games');
const errors = [];

function rel(p) {
  return path.relative(root, p).replace(/\\/g, '/');
}

async function collectHtml(dir) {
  const out = [];
  for (const dirent of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, dirent.name);
    if (dirent.isDirectory()) {
      if (dirent.name === 'node_modules' || dirent.name.startsWith('.')) continue;
      out.push(...(await collectHtml(full)));
    } else if (dirent.name.endsWith('.html')) {
      out.push(full);
    }
  }
  return out;
}

/* 1. 每个游戏目录必须有 meta.json 与 index.html */
const gameDirs = (await readdir(gamesDir, { withFileTypes: true }))
  .filter((d) => d.isDirectory())
  .map((d) => d.name);

for (const name of gameDirs) {
  for (const file of ['meta.json', 'index.html']) {
    if (!existsSync(path.join(gamesDir, name, file))) {
      errors.push(`games/${name}: 缺少 ${file}`);
    }
  }
}

/* 2. 清单必须覆盖所有游戏目录，且路径存在 */
const manifestFile = path.join(gamesDir, 'manifest.json');
if (!existsSync(manifestFile)) {
  errors.push('games/manifest.json 不存在，请先运行 npm run manifest');
} else {
  let manifest;
  try {
    manifest = JSON.parse(await readFile(manifestFile, 'utf8'));
  } catch (err) {
    errors.push(`games/manifest.json 解析失败：${err.message}`);
  }
  if (manifest) {
    const listed = new Set((manifest.games || []).map((g) => g.slug));
    for (const name of gameDirs) {
      if (!listed.has(name)) errors.push(`games/${name}: 未出现在 manifest.json 中`);
    }
    for (const game of manifest.games || []) {
      for (const key of ['slug', 'title', 'titleEn', 'tagline', 'taglineEn', 'category', 'categoryEn', 'icon', 'path']) {
        if (!game[key]) errors.push(`manifest.json: 条目 ${game.slug || '?'} 缺少 ${key}`);
      }
      if (game.path && !existsSync(path.join(root, game.path, 'index.html'))) {
        errors.push(`manifest.json: ${game.slug} 的 path 指向不存在的页面`);
      }
    }
  }
}

/* 3. 所有 HTML 中引用的本地 href/src 必须存在 */
const htmlFiles = await collectHtml(root);
const refPattern = /(?:href|src)="([^"]+)"/g;

for (const file of htmlFiles) {
  const html = await readFile(file, 'utf8');
  let match;
  while ((match = refPattern.exec(html)) !== null) {
    const ref = match[1];
    if (/^(https?:|mailto:|tel:|data:|javascript:|#)/.test(ref)) continue;
    const clean = ref.split('#')[0].split('?')[0];
    if (!clean) continue;
    const target = path.resolve(path.dirname(file), clean);
    if (!existsSync(target)) {
      errors.push(`${rel(file)}: 引用的资源不存在 -> ${ref}`);
    }
  }
}

if (errors.length) {
  console.error(`检查发现 ${errors.length} 个问题：`);
  for (const line of errors) console.error(`  - ${line}`);
  process.exitCode = 1;
} else {
  console.log(`检查通过：${gameDirs.length} 款游戏、${htmlFiles.length} 个页面，本地资源引用全部存在。`);
}
