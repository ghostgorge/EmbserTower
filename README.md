# 烬塔：最后的守夜人

40 层魔塔，HD-2D 画面。太阳熄灭七十年了，你是第九个上塔添薪的人，前八个没有一个回来。

![标题](docs/img/title.jpg)

| 冰原：用法杖把水冻成路 | 锻炉：碎星锤砸开裂墙 |
|---|---|
| ![13 层](docs/img/f13.jpg) | ![28 层](docs/img/f28.jpg) |

每一仗要掉多少血，都写在怪物脚下。没有随机，没有手速，只有顺序。

- **8 章，每章一件神器、一种机制**：提灯烧荆棘、护手推巨石、法杖冻水面、镜子对称传送、钩爪飞过深坑、碎星锤砸裂墙、双相之铃切换红蓝方块、羽毛飞回任意楼层
- **剧情**：每一位首领都是一位没能回来的守夜人。4 个结局，7 件遗物，24 个成就
- **难度**：从头到尾逐步抬升，用自动求解器和模拟玩家校准过，数据见 [难度曲线](docs/03-难度曲线.md)
- **不会白打**：撤销不限次，每层自动存档，卡住了可以问提灯里的烛

## 安装

到 [Releases](../../releases/latest) 下载。每次推送代码，GitHub 会自动测试、打包并更新这里的文件；改 `package.json` 里的版本号就会新建一个 Release。

| 平台 | 文件 | 说明 |
|---|---|---|
| Windows 10/11 | `EmberTower.exe` | 双击就能玩，不用安装。没有代码签名，第一次打开可能弹出 SmartScreen，点「更多信息 → 仍要运行」 |
| 安卓 7.0 以上 | `EmberTower.apk` | 允许「安装未知应用」后点开安装。不需要任何权限，不联网。想让新版能直接覆盖旧版，要先在仓库密钥里设置 `ANDROID_KEYSTORE`（签名文件的 base64），否则每次打包签名都不同 |
| iPhone / iPad（iOS 15 以上） | `EmberTower-unsigned.ipa` | 苹果要求先签名才能装，见下面 |
| 网页 | `EmberTower.html` | 一个文件，双击用浏览器打开 |

**iOS 怎么装**：苹果不允许直接安装未签名的包，任选一种办法：

1. 用 [Sideloadly](https://sideloadly.io) 或 [AltStore](https://altstore.io) 加自己的 Apple ID 签名安装。免费账号签的 7 天后要重签一次。
2. 有 Mac 的话，在 `mobile/ios` 里运行 `xcodegen`，用 Xcode 打开工程，选自己的团队后直接装到手机。
3. 要发给别人或上架，需要苹果开发者账号（每年 99 美元）。

## 操作

| | 电脑 | 手机 |
|---|---|---|
| 移动 | 方向键 / WASD / 鼠标点格子 | 点格子，或滑动 |
| 看怪物详情 | 鼠标停在上面 | 长按 |
| 撤销 / 提示 | Z / H | 底部按钮 |
| 镜 / 铃 / 羽 | Q / E / G | 底部按钮 |
| 道具 / 图鉴 / 菜单 | 1–7 / B / Esc | 底部按钮 |
| 全屏 | F11 | —— |

也支持手柄。

## 开发

```
npm ci
npm run dev                    # 本地预览 http://localhost:5173
npm run build                  # 生成 dist/index.html
npm test                       # 规则测试，包含一份从头打到最终首领的走法
npm run e2e                    # 浏览器实测，需要全局装好 Playwright
node desktop/build.mjs         # Windows exe，需要 Go 1.26 以上，任何系统都能编译
sh mobile/android/build.sh     # 安卓 APK，依赖见脚本开头
```

| 文档 | 内容 |
|---|---|
| [01-经典魔塔Prompt](docs/01-经典魔塔Prompt.md) | 动手之前写的提示词 |
| [02-整体设计稿](docs/02-整体设计稿.md) | 剧情、关卡、神器、数值、画面 |
| [03-难度曲线](docs/03-难度曲线.md) | 每层压力和校准方法 |
| [04-彩蛋](docs/04-彩蛋.md) | 剧透 |

`legacy/` 是原来的 Python 版。仓库里一直缺 `core/`，所以它不能运行，留作参考。

## 素材与授权

- 角色和怪物底图：[DungeonTileset II](https://0x72.itch.io/dungeontileset-ii)，作者 0x72，CC0；改过颜色，并补画了一部分
- 字体：思源宋体（Noto Serif SC）子集，SIL Open Font License 1.1
- 三维渲染：[three.js](https://threejs.org)，MIT
- Windows 外壳：[Wails](https://wails.io) / go-webview2，MIT
- 场景、道具、特效、音乐和音效都由代码生成

## 抖音小站版

`npm run build:douyin` 生成 `dist-douyin.zip`（需要官方 `douyin-interact-bridge-cli`）。规则、关卡、剧情和 3D 画面直接用 `src/`，`douyin/` 里只放平台入口、画在画布上的界面、云存档和录好的音频。改了 `src/audio.js` 要重跑 `node douyin/tools/bake-audio.mjs`，改了文字要重跑 `sh douyin/tools/font.sh`。
