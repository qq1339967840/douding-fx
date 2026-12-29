# 豆丁粒子库

双击 [preview.html](./preview.html) 打开离线图鉴。可以试放 13 种特效、拖动时间轴、修改 JSON 配方、复制调用代码，也能导出透明帧表。页面自带渲染器，单独拷到另一台电脑就能用。

![花雨凯旋在夜间温室中的预览，左侧为特效目录，底部可以调整大小、颜色和种子](./preview.jpg)

| 要做什么 | 从哪里开始 |
| --- | --- |
| 接入浏览器游戏 | 复制 [index.js](./index.js)，TypeScript 项目一并复制 [index.d.ts](./index.d.ts) |
| 新建或修改一个特效 | 图鉴的「配方」按钮、[制作指南](./AUTHORING.md) 和 [风铃花示例](./examples/bellflower.json) |
| 在其他引擎中播放 | 「导出帧表」下载当前 PNG 与 JSON，或选「整包 ZIP」一次获取 13 组默认资源 |
| 批量生成或做工具 | [atlas.js](./atlas.js) 生成单张图集，[archive.js](./archive.js) 生成全套 ZIP。两者均为可选模块 |

## 接入游戏

运行层是一个 ES 模块。它只关心事件名、坐标、方向和时间，无需安装依赖、读取图片或创建自己的动画循环。下面假定本文件与 `particles/` 目录同级。

```js
import { createParticles } from './particles/index.js'

const fx = createParticles({
  seed: 42,
  maxParticles: 420,
  reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches
})

// 由游戏的表现层订阅已结算的命中事件。
export function onStrike({ x, y, vx, vy, critical }) {
  fx.emit(critical ? 'crit' : 'hit', x, y, {
    angle: Math.atan2(vy, vx),
    scale: critical ? 1.1 : 1
  })
}

export function updateEffects(dtSeconds) {
  fx.update(dtSeconds)
}

export function drawEffects(worldContext) {
  fx.draw(worldContext)
}

export function endRun() {
  fx.clear()
}
```

- 一次命中调用一次 `emit`。即使粒子池已满或完全关闭，伤害、掉落、碰撞和首领阶段都照常结算。
- 每个模拟步传入秒。若主循环得到的是毫秒，先除以 1000。暂停时停止推进，仍可反复绘制同一时刻。
- 在世界相机变换生效时调用 `draw`，然后绘制 HUD。世界坐标原点由宿主决定，向右为 0 弧度，向下为 π/2。不要再给位置乘一次设备像素比。
- 绘制会保存并恢复 Canvas 状态，沿用相机矩阵及透明度。在支持 `Path2D` 的浏览器里也保留当前路径。简易 Canvas 兼容层会使用 `beginPath()`。
- 不需要特效的模拟、服务端或测试可以省去整个模块。需要冻结画面复现问题时，记录独立的粒子种子和事件顺序。

### 触发位置与成本

数量为一次正常触发、预算充足时的分配数，包含尚在等待的粒子。寿命是配方可能达到的上限，具体时长取决于种子。

| 事件 | 建议原点与时机 | 数量 | 最长秒数 | 优先级 |
| --- | --- | ---: | ---: | ---: |
| `shot` | 豆荚发射口，沿出射方向 | 7 | 0.22 | 0 |
| `slash` | 攻击者中心，朝向斩击方向 | 14 | 0.42 | 1 |
| `hit` | 命中点，沿冲击方向 | 13 | 0.32 | 1 |
| `crit` | 暴击命中点，同一次命中可省去 `hit` | 36 | 0.495 | 2 |
| `hurt` | 角色中心，实际扣血时触发 | 22 | 0.43 | 3 |
| `kill` | 普通敌人离场前的最后坐标 | 25 | 0.73 | 1 |
| `dash` | 冲刺起点，传入前进方向，尾迹自动朝后 | 17 | 0.48 | 1 |
| `pickup` | 掉落物被拾取的位置 | 11 | 0.35 | 0 |
| `level` | 角色脚下，升级成功时 | 43 | 1.00 | 3 |
| `spawn` | 显形中心，先收拢再亮起 | 22 | 0.54 | 1 |
| `boss` | 首领中心，入场或切阶段时 | 56 | 0.97 | 3 |
| `victory` | 结算主角或画面中心 | 89 | 1.731 | 3 |
| `heal` | 回复目标中心，实际回血时 | 18 | 0.92 | 2 |

### 常用接口

| 接口 | 约定 |
| --- | --- |
| `fx.emit(name, x, y, options?)` | 返回本次实际分配数。未知事件、无效位置或非正尺寸返回 0 |
| `options.angle / scale / color` | 朝向用弧度，正尺寸限制在 0.01 至 8 倍，主色支持 `#RGB` 和 `#RRGGBB`。`level`、`victory`、`heal` 固定向上 |
| `fx.update(seconds)` 与 `fx.draw(ctx)` | 时间推进与绘制完全分开。绘制不会消耗随机数 |
| `fx.count / fx.maxParticles` | 当前占用数与容量。默认 420，可配置整数 0 至 4096 |
| `fx.duration(name)` 与 `fx.remaining` | 前者返回单个配方的寿命上限，后者返回当前整池清空还需的秒数 |
| `fx.clear()` | 清空画面，继续使用当前随机序列 |
| `fx.reset(seed?)` | 清空画面并回到最近指定的种子，或设置新的安全整数种子。随机数生成器使用种子的低 32 位 |
| `fx.setReducedMotion(boolean)` | 切换时清空已有特效。开启后每次只显示一个静止淡出的标记，最多共 32 个，持续 0.24 秒 |
| `particleEvents` 与 `fx.names` | 内置事件列表、当前实例实际可用的事件列表 |
| `getParticlePreset(name)` | 返回可任意修改的内置配方副本，未知名称返回 `null` |

预算满时先淘汰最低可用优先级中的最早一批粒子。普通射击不能挤掉受伤或首领入场反馈。每个实例使用独立随机序列，绘制频率不改变采样结果。要复现同一场景，还要保持模拟时间、发射顺序、参数和预算相同。

## 验收与维护

在 `particles/` 目录执行，下列命令无需安装依赖。本项目使用 Node.js 24 验证。

```sh
npm test
```

单元测试覆盖 13 组内置效果、固定种子重放、不同时间步、优先级、减弱动效、Canvas 状态恢复、配方扩展、帧表元数据与 ZIP 结构。改动 `index.js`、`atlas.js` 或 `archive.js` 后，将最新源码同步进离线预览，再执行测试。

```sh
node sync-preview.mjs
npm test
```

手动验收可以按以下顺序进行。

1. 断网打开 `preview.html`，按方向键切换特效，暂停并拖时间轴。切到「原尺寸」检查游戏尺度下的辨识度。
2. 选择挥砍，按住画布向不同方向拖动。切换减弱动效后，只应看到静止标记淡出。
3. 在「配方」中导入 `examples/bellflower.json`，应用并导出单张 PNG 与 JSON，确认帧边缘透明。
4. 下载内置整包，解压后应有 1 个索引、13 张 PNG、13 份帧表和 13 份可再次载入的配方。

温室、参照物和粒子均为本项目程序绘制，未使用原游戏贴图或粒子资源。温室与参照物只出现在图鉴中。浏览器的栅格化及 PNG 编码实现可能存在细微差异，回归测试应以参数、几何和有效像素为准。
