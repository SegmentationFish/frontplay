# FrontPlay

浏览器小游戏合集，纯静态，无构建步骤，可部署到 GitHub Pages。界面支持中英双语。

## 许可证

FrontPlay 采用 [GNU Affero General Public License v3.0](LICENSE) 发布。这是 copyleft 许可证，要求如果你修改并分发源代码，必须开放修改后的完整源代码。

各游戏为 FrontPlay 独立实现，使用自制界面和程序逻辑。

## 游戏

## 游戏

| 游戏 | 目录 |
| --- | --- |
| 贪吃蛇（穿墙） | `games/snake/` |
| 贪吃蛇 HD | `games/snake-hd/` |
| 俄罗斯方块 | `games/tetris/` |
| 倒水（3D） | `games/water-sort/` |
| 2048 | `games/2048/` |
| 打砖块 | `games/breakout/` |
| 扫雷 | `games/minesweeper/` |
| 跳一跳（3D） | `games/jump/` |
| 点点连方格 | `games/dots/` |
| 记忆力配对 | `games/memory-match/` |
| 人群冲刺 | `games/phi/` |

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

`meta.json` 示例（中英字段均为必填）：

```json
{
  "slug": "snake",
  "title": "贪吃蛇",
  "titleEn": "Snake",
  "tagline": "吃掉果实，可穿墙，别咬到自己。",
  "taglineEn": "Eat, grow, and wrap around the walls.",
  "category": "街机",
  "categoryEn": "Arcade",
  "difficulty": "轻松",
  "difficultyEn": "Easy",
  "tags": ["反应", "经典"],
  "tagsEn": ["Reflex", "Classic"],
  "icon": "snake",
  "added": "2026-12-30",
  "version": "1.1.0",
  "best": { "mode": "high", "prefix": "最高", "unit": "分", "prefixEn": "Best", "unitEn": "pts" }
}
```

- `slug` 必须与目录名一致。
- `best` 可省略；`mode` 为 `high` 或 `low`。
- `icon` 对应 `assets/hub.js` 中的缩略图键，未匹配时使用默认图形。

## 双语

页面右上角的 `EN / 中` 按钮切换语言，选择保存在 `localStorage` 的 `frontplay:lang`。页面文案用 `data-i18n` 标记，脚本内通过 `FrontPlay.i18n.t(key, vars)` 取词；共享文案在 `shared/i18n.js`，各游戏字典在对应 `game.js` 顶部。

## 人群冲刺

games/phi/ 是一个本地 Canvas 小游戏：蓝色队伍自动向前推进，玩家在 +、-、×、÷ 数字通道中做选择，最后与红色队伍战斗。队伍人数更多的一方获胜。

## 3D 渲染

倒水与跳一跳使用本地打包的 Three.js（r160，MIT，`shared/vendor/three.module.min.js`），无需联网即可运行：

- 跳一跳：正交等距相机、方向光阴影、立方块棋子，蓄力压扁 → 起跳拉伸 → 抛物线 → 落地回弹。
- 倒水：圆柱玻璃瓶与分段液体，倒水时源瓶抬起、倾斜、液流注入、液面变化后复位；可拖动旋转视角。

## 触屏

- 贪吃蛇滑动或屏幕方向键；2048 滑动；打砖块拖动挡板；扫雷点击翻开、长按标旗。
- 点点连方格点击画线；记忆力配对点击翻牌。
- 俄罗斯方块使用屏幕按键，左右与下键支持长按连发。
- 跳一跳按住蓄力、松开跳跃；倒水点按瓶子，拖动任意位置旋转视角。
- 人群冲刺使用方向键、A/D 或触屏按钮选择数字通道。
- 两个 3D 游戏在触屏设备上降低像素比上限；倒水关闭阴影并只在有动画时重绘，静止时不占用 GPU。

## 部署

使用 GitHub Pages 的分支部署：

1. 在仓库 **Settings → Pages → Build and deployment** 中，Source 选择 **Deploy from a branch**。
2. 分支选择 `main`，目录选择 `/ (root)`，保存后站点发布于 `https://<用户名>.github.io/frontplay/`。

之后每次推送 `main` 即更新站点；清单在提交前由 `npm run manifest` 生成。

如需每次推送自动重建清单，可改用 Actions 部署：把 `scripts/deploy-pages.yml` 复制为 `.github/workflows/deploy.yml` 并推送（Token 需 `workflow` 权限），再将 Source 切换为 **GitHub Actions**。

## 校验

```bash
npm run manifest
npm run check
```
