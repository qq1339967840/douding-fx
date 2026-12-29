# 豆丁 · 可复用的声音与粒子

[主游戏](https://github.com/qq1339967840/douding) 使用这里的三个独立 ES 模块。解压后双击 [素材工坊 index.html](index.html)，切换三首配乐，按数字键 1 到 4 联动试听音效和粒子。请保留同级目录，音乐优先读取本地 MP3，缺失时尝试 WAV。修改音效、粒子或总览模板后在根目录执行 `npm run build` 重建工坊。各模块的独立预览见下表。运行层无需联网、第三方库或游戏状态。

| 目录 | 可直接使用 | 如何编辑 |
| --- | --- | --- |
| [音乐](music/README.md) | [试听](music/preview.html) · [三段 48 kHz WAV 母带与 MP3](music/tracks) | 修改播放器或更换循环，执行 `npm --prefix music run build`。重新编码需 FFmpeg。 |
| [音效](sfx/README.md) | [试音台](sfx/preview.html) · [18 个 WAV 和音量清单](sfx/wav) | 调节速度、增益或改合成器，再用 `npm --prefix sfx run export` 导出。 |
| [粒子](particles/README.md) | [13 种粒子编辑器](particles/preview.html) · [新建配方](particles/AUTHORING.md) | 亦可一键导出 PNG 帧表、帧信息和配方 ZIP，供其他引擎使用。 |

![粒子工具预览](particles/preview.jpg)

## 独立接入

仅复制所需子目录里的 `index.js` 和可选的 `index.d.ts` 即可。下面的例子放进已有项目的模块入口，让交互按钮解锁浏览器声音。

```js
import { createMusic } from './music/index.js'
import { createSfx } from './sfx/index.js'
import { createParticles } from './particles/index.js'

const particles = createParticles({ seed: 42, maxParticles: 400 })
let music, sfx
document.querySelector('button').addEventListener('click', async () => {
  const audio = new AudioContext()
  await audio.resume()
  music = createMusic(audio)
  sfx = createSfx(audio)
  music.setVolume(0.38)
  await music.play('battle')
}, {once: true})

function onHit(x, y, angle) {
  sfx?.play('hit')
  particles.emit('hit', x, y, { angle })
}
// 在宿主的每帧逻辑中调用 particles.update(dtSeconds) 与 particles.draw(context2D)
```

浏览器隐藏、暂停、重试及销毁时，由宿主管理音频上下文、停播及粒子清理。音频总线以首个用户手势为起点。角色中心、武器发射点等坐标由宿主传入。粒子时间以秒为单位，方向为屏幕坐标下的弧度。

## 验收与交接

- Node.js 22 或更高版本，在仓库根目录执行 `npm test`。标准测试无需网络。各包的测试脚本可独立运行。
- 与主仓库并排放置，在主仓库执行 `npm run sync:fx`，再执行 `npm run verify`。主仓库记录同步版本对应的文件摘要，离线包只内嵌运行必需的模块。
- 配乐为 Sound 原创生成后进行剪辑、定长循环及混音。音效由本仓库程序合成，粒子由 Canvas 绘制。未取用任何参考游戏的音频、美术或程序。
- 本仓库未指定开源或第三方素材再授权条款。团队对外发行、商业授权或拆分出售前请核对生成素材的适用条款。
