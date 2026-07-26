# Birdy Hop

一款使用原生 JavaScript、Canvas 2D 和 Skyline 构建的竖屏微信小程序休闲游戏。点击屏幕控制小鸟飞行，穿越随机生成的障碍并挑战更高分数。

## 界面预览

<p align="center">
  <img src="output/ui-concepts/01-ready.png" alt="准备界面" width="23%">
  <img src="output/ui-concepts/02-playing.png" alt="游戏界面" width="23%">
  <img src="output/ui-concepts/03-paused.png" alt="暂停界面" width="23%">
  <img src="output/ui-concepts/04-game-over.png" alt="结算界面" width="23%">
</p>

### 角色设计来源

小鸟角色的原始设计参考保存在 [`output/ui-concepts/bird-character-reference.jpg`](output/ui-concepts/bird-character-reference.jpg)。游戏运行时使用的 [`assets/bird.png`](assets/bird.png) 和 [`assets/bird-flap.png`](assets/bird-flap.png) 均基于该参考图整理和制作。

## 功能特点

- 点击屏幕起飞，基于重力和速度的连续运动反馈。
- 随机生成障碍，限制相邻开口偏移，避免不可通过的极端组合。
- 难度随分数逐步提升，并设置最高速度上限。
- 支持准备、游戏中、暂停和游戏结束四种状态。
- 本地保存历史最高分和反馈开关。
- 支持暂停、继续、重新开始和微信成绩分享。
- 提供 Web Audio 音效与轻量震动反馈，不支持相关能力时不影响核心玩法。
- 小程序进入后台时自动暂停，返回前台后由玩家主动继续。

## 技术方案

| 项目 | 方案 |
| --- | --- |
| 平台 | 原生微信小程序 |
| 语言 | JavaScript |
| 页面渲染 | Skyline |
| 组件框架 | glass-easel |
| 游戏画面 | Canvas 2D |
| 动画循环 | `requestAnimationFrame` + 时间差更新 |
| 本地存储 | `wx.getStorageSync` / `wx.setStorageSync` |
| 测试 | Node.js 内置测试运行器 |

Skyline 所需配置统一放在应用级 `app.json` 中，页面直接继承：

```json
{
  "renderer": "skyline",
  "componentFramework": "glass-easel",
  "rendererOptions": {
    "skyline": {
      "defaultDisplayBlock": true
    }
  },
  "lazyCodeLoading": "requiredComponents"
}
```

## 快速开始

### 环境要求

- 微信开发者工具，建议使用支持 Skyline 的稳定版本。
- 微信小程序基础库 `3.6.4` 或更高版本。
- Node.js 18 或更高版本，仅运行自动化测试时需要。

### 导入项目

1. 克隆仓库：

   ```powershell
   git clone https://github.com/yangguo318/Birdy-Hop.git
   cd Birdy-Hop
   ```

2. 打开微信开发者工具，选择“导入项目”。
3. 项目目录选择仓库根目录。
4. 确认 `project.config.json` 中的 `appid` 与当前开发账号一致。
5. 完成导入后点击“编译”，入口页面为 `pages/game/game`。

## 操作说明

- 准备状态：点击游戏区域开始。
- 游戏状态：点击游戏区域让小鸟向上飞行。
- 右上角按钮：切换反馈或暂停游戏。
- 暂停面板：继续、重新开始或返回准备状态。
- 结算面板：立即重玩或分享当前成绩。

## 自动化测试

项目没有第三方运行时依赖。安装 Node.js 后执行：

```powershell
npm test
```

测试覆盖状态切换、碰撞边界、障碍开口约束、单次计分和最高分更新。

## 目录结构

```text
bird-fly/
├─ app.js                     小程序入口
├─ app.json                   全局配置与 Skyline 设置
├─ app.wxss                   全局样式
├─ pages/game/                游戏页面与生命周期
├─ game/
│  ├─ config.js               状态和玩法参数
│  ├─ engine.js               游戏状态机与核心循环数据
│  ├─ physics.js              运动计算
│  ├─ collision.js            碰撞检测
│  ├─ spawner.js              障碍生成
│  └─ renderer.js             Canvas 2D 绘制与交互区域
├─ tests/                     核心逻辑测试
├─ output/ui-concepts/        四种游戏状态的视觉方案
└─ DEVELOPMENT_PLAN.md        产品、技术与验收方案
```

## 方案文档

完整的产品范围、玩法参数、状态设计、Skyline 配置、性能目标和验收标准参见 [开发方案书](DEVELOPMENT_PLAN.md)。
