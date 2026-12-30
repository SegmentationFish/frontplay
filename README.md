# FrontPlay

浏览器小游戏合集。纯静态，无构建步骤，可部署到 GitHub Pages。

## 游戏

| 游戏 | 目录 |
| --- | --- |
| 贪吃蛇 | `games/snake/` |
| 俄罗斯方块 | `games/tetris/` |
| 倒水 | `games/water-sort/` |
| 2048 | `games/2048/` |
| 打砖块 | `games/breakout/` |
| 扫雷 | `games/minesweeper/` |

## 本地预览

```bash
python -m http.server 8080
# 打开 http://localhost:8080
```

主页通过 `fetch` 读取 `games/manifest.json`，需经 HTTP 访问。

## 新增游戏

1. 在 `games/` 下新建文件夹，放入 `index.html` 与 `meta.json`。
2. 运行 `npm run manifest`，提交并推送。

主页运行时读取清单，无需改动 `index.html` 或 `assets/hub.js`。

`meta.json` 字段：

```json
{
  "slug": "snake",
  "title": "贪吃蛇",
  "tagline": "吃掉果实，别碰到墙和自己。",
  "category": "街机",
  "difficulty": "轻松",
  "tags": ["反应", "经典"],
  "icon": "snake",
  "added": "2026-12-30",
  "version": "1.0.0",
  "best": { "mode": "high", "prefix": "最高", "unit": "分" }
}
```

- `slug` 必须与目录名一致。
- `best` 可省略；`mode` 为 `high` 或 `low`。
- `icon` 对应 `assets/hub.js` 中的缩略图键，未匹配时使用默认图形。

## 部署

仓库已配置 GitHub Pages 的分支部署：推送到 `main` 后，站点直接由分支根目录提供。

首次部署需在仓库 **Settings → Pages → Build and deployment** 中将 Source 设为 **Deploy from a branch**，分支选择 `main`，目录选择 `/ (root)`。

如需在每次推送时自动重建清单，可启用 Actions 部署：把 `scripts/deploy-pages.yml` 复制为 `.github/workflows/deploy.yml` 并推送（推送账号的 Token 需要 `workflow` 权限），再把 Pages 的 Source 切换为 **GitHub Actions**。

## 校验

```bash
npm run manifest
npm run check
```
