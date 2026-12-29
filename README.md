# Birdy Hop 1.0.0

[20 秒游戏预告](output/review/birdy-hop.mp4) · [本机验收和玩法统计](LOCAL_REVIEW.md) · [发布资料与数据使用说明](RELEASE.md)

一款使用原生 JavaScript 和 Canvas 2D 构建的竖屏微信小游戏。点击屏幕控制小鸟飞行，穿越随机生成的障碍并挑战更高分数。

## 界面预览

![首页、金币商店、关卡导航和结算](output/review/interface.png)

[本轮首页对比](output/review/detail-compare.png) · [早期版本对比](output/review/home-compare.png) · [分享卡预览](output/review/score-card.png)

![云端、星环、深海、熔岩和冰原](output/review/gameplay.png)

### 云端草原障碍柱

[同一画面前后对比](output/review/pillars-compare.png) · [五种柱型图鉴](output/review/pillars.png)

暖色砂岩柱用嫩绿草边标出开口，柱身有羽翼刻纹、摇摆藤蔓和铆钉木板。红黄彩旗伸入通道的部分仍会碰撞。遇到电门时，黄黑条纹标出电极，薄荷绿灯标出绕行口。

### 后四关主题障碍

[12 种外观图鉴](output/review/world-hazards.png) · [四关后期同屏实跑](output/review/world-hazards.mp4)

| 关卡 | 障碍与动态 |
| --- | --- |
| 星环轨道 | 三色晶矿嵌入陨石，通道上下两侧反向自转 |
| 珊瑚深海 | 水母随潮汐起伏，伞盖轻缩，发光触须错落摆动 |
| 熔岩峡谷 | 岩壳间露出火芯，尾焰朝通道外侧摆动 |
| 极光冰原 | 上方浮冰覆雪，下方冰尖结霜，晶面交替闪光 |

### 道具、陷阱与配乐

[30 秒带声音的实跑预览](output/review/flight-mix.mp4) · [图标图鉴](output/review/icons.png) · [首页配乐](assets/audio/bgm-menu.mp3) · [飞行配乐](assets/audio/bgm-main.mp3)

普通道具用薄荷色边框，稀有道具用金色边框。拾取道具时图标原地淡出，提示在固定位置显示图标和作用，保留音效并取消拾取振动。护盾抵挡和界面操作仍按设置振动。顶部最多同时显示三种效果，连击时保留两种。最先结束的效果显示秒数，最后一秒变为橙色。护盾按可抵挡次数显示。

机械陷阱使用红色金属、刀刃和警示纹。三角叹号提示危险，虚线标出影响范围或落石轨迹。停用的电门会变暗，电弧和警报同时消失。

两首原创配乐共用一段旋律。首页以电钢琴和拨弦为主，起飞时换成木琴、笛声和鼓点。拾取道具、触发电门、护盾抵挡或受伤时，配乐短暂降低音量。太空关保留安静的音效设计，深海恢复配乐，之后两次转场继续播放。

### 五关动态背景

[背景改版前后对比](output/review/backgrounds-compare.png) · [观看五关同屏动画](output/review/landscapes.mp4) · [循环动图](output/review/landscapes.gif) · [卡通背景原画与生成提示词](output/landscape-art/cartoon/prompts.md)

五关采用低细节卡通背景。山丘、海底遗迹和雪峰集中在画面下方，中间以开阔的天空或海水为主。星点、气泡和雪片减少，让小鸟、怪物和拾取物的深色轮廓更清晰。

首页风车转动，云朵漂过灯塔。起飞后，近景和中景按实际飞行距离向左移动，速度分别为障碍移动速度的 54% 和 17%。分数提高时景物随之加速，沙漏生效时同步减速。

| 航线 | 动态细节 |
| --- | --- |
| 云端草原 | 云层以不同速度掠过浮岛，热气球随风漂移，风车、灯塔和瀑布各自运动 |
| 星环轨道 | 卫星绕行，流星划过星空，星岩和水晶从下方经过 |
| 珊瑚深海 | 鲸摆尾游过珊瑚礁，水面光束、鱼群、气泡分层移动 |
| 熔岩峡谷 | 火山口间歇喷发，烟气上升，火星落向流动的熔岩 |
| 极光冰原 | 极光和倒影起伏，雪松与冰晶掠过湖岸，飞雪随风暴加速 |

背景动画跟随游戏时间，暂停时定格。正式飞行距离下一关还有 12 分时开始预载，转场时两幅画面交叉淡入淡出。每关保留原有的 Canvas 场景，供图片加载期间或失败时使用。

### 飞行路线与怪物

![五关怪物从入场到离屏](output/review/monster-flight.gif)

[同一通道两种飞法](output/review/monster-dodge.gif) · [预警截图](output/review/monsters.png) · [交会瞬间](output/review/monster-intercept.png) · [五关绕行视频](output/review/monsters.mp4) · [模拟报告](LOCAL_REVIEW.md#固定随机种子)

云端草原 6 分起在第一个合适的通道布置尖刺，15 分起可能遇到云翼蝠。障碍提前生成，实际入屏会晚几分。怪物会拦住两组障碍之间的飞行中线。黄色箭头朝上就提前拍翅，朝下就稍晚拍翅，从空着的一侧绕过。每关首次遇敌会显示文字提示。草原遇敌路段的金币也会顺着绕行方向排列。

云翼蝠先压低再俯冲，独眼星兽沿长弧滑行，刺球鱼连续摆动，熔火鬼蓄力后冲刺，冰角兽两次起伏后接近小鸟。怪物出现时就确定拦截高度，途中不会追着小鸟改向。转弯较大时，给下一处开口所在的一侧留出位置。错身后怪物朝外侧飞离，沙漏会放慢整个过程。

普通小鸟的碰撞半径为 16 像素，怪物为 17 像素。交会时两者中心相距 33 像素以内就有危险。下表的偏移指怪物中心到两处开口连线中点的垂直距离。偏移越小，飞过中线时需要让出的空间越多。护盾能挡住一次攻击，幽灵面具允许穿过，闪电能清除屏内怪物。

| 总分 | 关卡 | 基础速度（像素/秒） | 怪物 | 最小生成间隔（通道） | 拦截偏移（像素） |
| ---: | --- | ---: | --- | ---: | ---: |
| 0 | 云端草原 | 140 | 暂不出现 | — | — |
| 10 | 云端草原 | 146 | 暂不出现 | — | — |
| 15 | 云端草原 | 149 | 云翼蝠 | 18 | 28 |
| 30 | 云端草原 | 156 | 云翼蝠 | 16 | 28 |
| 60 | 云端草原 | 166 | 云翼蝠 | 15 | 27 |
| 90 | 云端草原 | 175 | 云翼蝠 | 14 | 26 |
| 150 | 星环轨道 | 185 | 独眼星兽 | 12 | 25 |
| 300 | 珊瑚深海 | 220 | 刺球鱼 | 10 | 24 |
| 450 | 熔岩峡谷 | 228 | 熔火鬼 | 9 | 23 |
| 600 | 极光冰原 | 235 | 冰角兽 | 8 | 21 |
| 690 | 极光冰原 | 242 | 冰角兽 | 7 | 19 |
| 750 | 极光冰原 | 246 | 冰角兽 | 6 | 17 |
| 900 及以上 | 极光冰原 | 260 | 冰角兽 | 5 | 14 |

云端草原前 4 分只需穿过普通柱间开口。4 分起开放连续斜坡，10 分起开放彩旗，12 分起开放 S 型通道，20 分起开放紧凑通道。基础开口由 218 像素逐步收窄到 90 分时的 180 像素。6、10、18、26、34、45 分依次开放尖刺、电门、风车、逆风云、落石和摆锤。首个尖刺仍避开高压与恢复通道，之后机械陷阱的随机生成尝试概率最高为 14%。

后四关按本关新增分数调整障碍。10、30 分时每组障碍从两个增到三个、四个，20、45 分才分别缩窄开口，60、90 分增大通道的最大高低差。前四关到 145 分时开始生成更宽、平缓的收尾通道，每关 150 分解锁下一关。冰原没有终点。

10 秒飞行时间内连续掉命时，接下来 3 秒新生成的通道会留出调整空间，暂停和复活不占用这段时间。云端草原仅剩一颗心时，后续柱间开口额外加宽 20 像素，金蛋在可选道具中的权重翻倍。若在前 60 分就只剩一颗心，本关单心时额外宽度为 54 像素。

基础速度按总分在相邻档位间逐分提速。转场延续基础速度，保留新关开头的宽通道。冰原风暴额外加速最多 7%，沙漏期间速度降至 60%。实际遇敌间隔还会受转弯、道具和休息通道影响。从已解锁的航线起飞时，难度按该关起点计算，单局得分从 0 开始。

### 鸟类图鉴

![18 款角色拍翅预览](output/review/flock.gif)

18 款角色在首页、商店大图和结算页使用矢量轮廓，眼神、喙部和羽毛纹理随鸟种变化。首页和商店大图每 0.96 秒完成一次拍翅，结算页保持静止。局内飞行和破壳复活共用精灵图，经典黄保留原来的飞行图。皮肤 ID、价格和解锁记录不变。

从首页底部的商店或左上角金币入口进入，点击头像即可放大预览，开启随机装备后，每次开局从已拥有的皮肤中抽取一个。复活时保留同一款，所有皮肤共用相同的碰撞半径。

### 角色设计来源

小鸟角色的原始设计参考保存在 [`output/ui-concepts/bird-character-reference.jpg`](output/ui-concepts/bird-character-reference.jpg)。经典黄在游戏中使用由原稿整理的[三帧精灵图](assets/bird-flap.png)。

新版画面由游戏运行时的 Canvas 2D 绘制。旧版[界面概念图](output/ui-concepts/)和[图标原稿](assets/birdy-hop-icon.png)保留作参考。

## 功能特点

- 点击屏幕起飞，基于重力和速度的连续运动反馈。
- 随机生成障碍，限制相邻开口偏移，避免不可通过的极端组合。
- 难度随分数逐步提升，并设置最高速度上限。
- 相邻柱子之间生成安全金币路线，支持本局计数、累计金币和收集反馈。
- 支持 15 种道具与金币连击：包括生命恢复、吸币、护盾、减重、减速、穿透、缩小、上升气流、陷阱停用、强化拍翅、双倍金币、传送与奖励道具。
- 每局有三条生命。撞击点出现羽毛和爱心减一提示，生命栏同步碎心。小鸟在安全位置破壳后自动起飞。最后一次撞击保留 0.45 秒再显示结算，成绩即时入账。掉命和结算保留音效，取消振动。查看[7 秒实跑](output/review/recovery.mp4)和[调整前后对比](output/review/recovery-compare.mp4)。机械陷阱共六种，另有彩旗。
- 在 150、300、450、600 分过关时分别进入星环轨道、珊瑚深海、熔岩峡谷、极光冰原。每次转场约 0.8 秒。
- 首页「航线」按顺序解锁。新玩家从云端草原开始，前四关各拿到 150 分即可解锁下一关并自动转场。极光冰原是无尽关。观看[新玩家、首关通关和全解锁三种界面](output/review/routes.png)。
- 通关后立即在本机保存解锁进度，旧版按历史最高分恢复。选关所得金币、任务、成绩正常结算，分享和好友榜只计本局实得分。「再飞一次」回到本局的起始关。
- 「每日」包含签到、飞行任务、金币任务和轮换挑战。「成就」可领取七项一次性奖励。
- 从首页打开金币商店即可购买或装备皮肤，设置面板可以独立控制音乐、音效和震动。
- 本地保存历史最高分、累计金币和反馈开关。
- 支持暂停、继续、重新开始、结算卡分享和主动同步好友榜。
- 提供 Web Audio 音效与轻量震动反馈，不支持相关能力时不影响核心玩法。
- 小游戏进入后台时自动暂停，返回前台后由玩家主动继续。

## 技术方案

| 项目 | 方案 |
| --- | --- |
| 平台 | 原生微信小游戏 |
| 语言 | JavaScript |
| 游戏入口 | 根目录 `game.js` / `game.json` |
| 平台适配 | `wx.createCanvas` 与小游戏生命周期 API |
| 游戏画面 | Canvas 2D |
| 动画循环 | `requestAnimationFrame` + 时间差更新 |
| 本地存储 | `wx.getStorageSync` / `wx.setStorageSync` |
| 测试 | Node.js 内置测试运行器 |

小游戏使用根目录 `game.json` 配置竖屏方向：

```json
{
  "deviceOrientation": "portrait",
  "openDataContext": "open-data",
  "showStatusBar": false
}
```

## 快速开始

### 环境要求

- 微信开发者工具稳定版本，导入时项目类型选择“小游戏”。
- 微信小游戏基础库 `3.6.4` 或更高版本。
- 开发脚本使用 Node.js 和 npm，本机验证使用 Node.js 24。运行小游戏无需安装开发依赖。

### 导入项目

1. 克隆仓库：

   ```powershell
   git clone https://github.com/yangguo318/Birdy-Hop.git
   cd Birdy-Hop
   ```

2. 打开微信开发者工具，选择“导入项目”。
3. 项目目录选择仓库根目录。
4. 确认 `project.config.json` 中的 `appid` 与当前开发账号一致。
5. 确认项目类型为“小游戏”，完成导入后点击“编译”，入口为根目录 `game.js`。

## 操作说明

- 准备状态：点击游戏区域开始。
- 游戏状态：点击游戏区域让小鸟向上飞行。
- 游戏中顶部按钮可切换音效或暂停。返回微信后手动继续游戏。
- 暂停面板：继续、重新开始或返回准备状态。
- 结算面板：返回首页、立即重玩或分享正式局成绩。

## 开发与验证

```powershell
npm ci
npm test
npm run balance
npm run review
npm run review:icons
npm run review:pillars
npm run review:hazards -- --video
npm run music:check
npm run review:mix
npm run review:recovery
npm run landscapes
npm run encounters
npm run stress
npm run size
npm run promo
```

- `npm run balance:routes` 用两组种子测试按提示绕行，再用第一组种子测试只瞄准洞口。每组每关满血起飞 200 次，统计[达标率、遇敌次数、怪物扣命和死因](output/review/balance-routes.json)。冰原以新增 150 分为测试目标。
- `npm run balance` 固定种子，分别输出[普通组前 50 局](output/review/balance-50.json)及[三组共 500 局](output/review/balance-500.json)。脚本只通过点击控制小鸟。
- `npm run review` 用本地 Canvas 在四种屏幕尺寸渲染 80 个场景，结果在 `output/review` 下。生成拍翅动图可另运行 `npm run review -- --gif`，需安装 FFmpeg。
- `npm run encounters` 使用固定种子录制五条已解锁航线的首次遇敌，输出预警与交会截图、同一通道两种飞法的对照动图、造型对比图、15 秒无声视频和五关并排动图。每个片段都检查怪物完整离屏。需安装 FFmpeg。
- `npm run stress` 在桌面软件画布上反复运行五关，记录重开后的堆内存和耗时。
- `npm run promo` 生成分享卡示例和 20 秒竖屏预告，需安装 FFmpeg。
- `npm run size` 按工程排除配置统计游戏代码和素材源文件。正式包体以微信工具的打包结果为准。
- `npm run art:monsters` 用开发依赖 sharp 从[透明原画](output/monster-art/monsters-source.png)裁出十个动作，按身体中心对齐，输出[怪物图集](assets/hazards/monsters.png)。更换原画时同步检查 `tools/pack-monsters.js` 的裁切框和中心坐标。原画和[绘图提示词](output/monster-art/prompts.md)不随游戏打包。
- `npm run art:landscapes` 从[卡通原画](output/landscape-art/cartoon/)的日景、夜景和滚动景物图集中裁出五张 JPEG 与一张透明图集，首页另用[原有云层](output/landscape-art/clouds.png)。更换原画时需在 `game/landscapes.js` 检查风车轴心、火山口等位置，设计坐标为 360 × 640。
- `npm run landscapes` 根据五关的实际飞行距离录制 9 秒同屏动画，输出视频、动图和截图，包含完整的冰原风暴周期，需安装 FFmpeg。
- `npm run art:icons` 从[道具和陷阱原画](output/icon-art/)裁出 21 个透明图标。原画由内置 imagegen 生成，已保存[绘图提示词](output/icon-art/prompts.md)。`npm run review:icons` 输出图鉴和四档屏幕下的 36 个布景样例。
- `npm run music` 根据 [32 小节曲谱和音色](tools/music.js) 离线合成两条立体声 MP3。`npm run audio:pickups` 重建金币和道具音效。`npm run music:check` 解码检查时长、接缝、响度与峰值。`npm run review:mix` 录制首页和固定种子实跑，模拟游戏音量变化。上述音频命令需安装带 libmp3lame 的 FFmpeg。
- `npm run art` 重新生成 17 套三帧精灵、3 张陨石图、红雀图标、首页插画、标题、航线小图、怪物图集、五关背景和道具陷阱图标。此命令会写入 `assets/skins`、`assets/hazards`、`assets/ui`、`assets/landscapes`、`assets/items`、`assets/traps` 和 `output/review`，不会覆盖经典黄的原始三帧图。
- 详见[本机验收与平衡报告](LOCAL_REVIEW.md)。

## 目录结构

```text
Birdy-Hop/
├─ game.js                    微信小游戏入口
├─ game.json                  微信小游戏配置
├─ game/
│  ├─ config.js               状态和玩法参数
│  ├─ engine.js               游戏状态机与核心循环数据
│  ├─ physics.js              运动计算
│  ├─ collision.js            碰撞检测
│  ├─ monsters.js             怪物进场、移动和碰撞
│  ├─ monster-art.js          五种怪物、预警和绕行箭头
│  ├─ spawner.js              云层障碍生成
│  ├─ space.js                陨石生成、通道约束与圆形碰撞
│  ├─ worlds.js               关卡门槛、洋流、雪暴与运动约束
│  ├─ biomes.js               各关场景、障碍和备用背景
│  ├─ landscapes.js           竖屏取景、分层动画和天气
│  ├─ lobby.js                首页、导航和加载动画
│  ├─ hud.js                  飞行分数、生命、计时和效果
│  ├─ ui-kit.js               共用的控件和矢量图标
│  ├─ plumage.js              角色大图及离线精灵绘制
│  ├─ panels.js               商店、航线、每日、成就与好友榜
│  ├─ progress.js             本地日历、任务与领奖
│  ├─ scenery.js              云层、星空和浮岛绘制
│  ├─ hazard-art.js           晶矿陨石、水母、火球与浮冰绘制
│  ├─ skins.js                皮肤目录、购买与装备
│  ├─ pickups.js              金币、道具、路线生成与拾取判定
│  ├─ renderer.js             Canvas 2D 绘制与交互区域
│  └─ wechat-runtime.js        画布、触摸、生命周期与分享适配
├─ open-data/                 微信开放数据域，负责绘制好友榜
├─ pages/game/                迁移前的小程序页面层，仅保留作参考
├─ tests/                     核心逻辑测试
├─ output/ui-concepts/        四种游戏状态的视觉方案
└─ DEVELOPMENT_PLAN.md        产品、技术与验收方案
```

## 方案文档

历史方案见[开发方案书](DEVELOPMENT_PLAN.md)，当前进度见[本机验收](LOCAL_REVIEW.md)和[太空关说明](SPACE_STAGE_DESIGN.md)。
