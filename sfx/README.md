# 豆丁 · 战斗与界面音效

双击 [preview.html](./preview.html) 可以离线试听，调节音量与速度，导出选中音效。速度改变会同时影响音高和时长。导出内容与试听使用同一份 PCM 数据。直接给其他引擎用的 [18 个 WAV](./wav/) 均为 48 kHz、16 位、单声道。[清单](./wav/manifest.json) 含时长、采样帧数、峰值和 RMS。

| 使用场景 | 事件 ID |
|---|---|
| 发射、挥砍、命中、暴击 | `shot`、`slash`、`hit`、`crit` |
| 受伤、击破、冲刺、恢复 | `hurt`、`kill`、`dash`、`heal` |
| 拾取、升级、交易、按钮 | `pickup`、`level`、`buy`、`click` |
| 敌方发射、怪物出现、警告、首领 | `enemyShot`、`spawn`、`warn`、`boss` |
| 胜利、失败 | `victory`、`defeat` |

## 游戏接入

复制 `index.js` 和可选的 `index.d.ts` 即可。宿主在用户点击开始时创建或唤醒音频上下文，音乐和音效可以共用该上下文。

```js
import { createSfx } from './sfx/index.js'
const ctx = new AudioContext()
await ctx.resume()
const fx = createSfx(ctx, { volume: 0.7 })
fx.play('crit', { gain: 0.9, pan: -0.25, rate: 1.05 })
fx.setVolume(0.6)
// 切换场景时可调用 fx.stopAll()
// 卸载时调用 fx.dispose()，宿主负责关闭 ctx
```

- `volume` 和单次 `gain` 为 0 到 1。声像 `pan` 为 −1 到 1，变速 `rate` 为 0.5 到 2。可传入 `destination` 接到宿主的混音总线。
- `play` 成功时返回 true。未知 ID、冷却期、并发已满或结束使用后返回 false。首次合成后缓存音频缓冲区，短促音效会按固定顺序轻微变调，避免连续打击完全重复。
- 最多同时播放 20 个音效。达到 16 时，冷却少于 100 毫秒的低优先级事件停止入队。混合信号经过软限幅，默认音量下峰值不超过约 0.672。多轨合并时仍需控制宿主总线增益。
- `renderSfx(id, sampleRate)` 可获得单声道 Float32Array。配合 `wav.js` 中的 `encodeWav(pcm, sampleRate, {gain, rate})` 生成 PCM16 文件。默认采样率为 48000 Hz。

## 再制作

Node.js 20+，无需装依赖。在本目录运行以下命令。

```sh
node export.mjs
node export.mjs ./out-44100 44100
node sync-preview.mjs
npm test
```

第一条命令重建仓库随附的 WAV 与清单，第二条演示另行输出到指定目录。第三条将当前合成器、编码器内嵌到试音台。修改 `index.js` 或 `wav.js` 后请重新导出、同步再测试。试音台内的 bundle 标记之间由脚本维护。

调音时修改 `index.js` 的 `patches`。每项依次包含冷却毫秒、目标峰值、声层数组。每个声层依次填写音色、起点毫秒、持续毫秒、起止频率、强度、起音毫秒和衰减指数。木质谐波、正弦扫频和带通噪声由本地算法原创合成。噪声种子固定，追加事件请放在末尾。新增事件时同步更新类型、试音台按键与说明及测试。

音效未使用游戏原文件、外部采样或云端生成文件。编辑器 [Game SFX Pack](https://game-sfx-pack.penova-plugin.workers.dev/?sample=1&profile=soft&rate=48000) 可单独用于探索柔和音色，运行与导出均无需连接该服务。
