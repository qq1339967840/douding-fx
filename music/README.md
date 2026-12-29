# 豆丁配乐 · 温室的三个时刻

双击 [preview.html](./preview.html) 可离线试听三个循环。项目中只需复制 [index.js](./index.js) 并从构建入口导入。音乐不读取角色、场景或存档，宿主只需传入一个 Web Audio 总线和当前曲目。

| ID | 曲名与用途 | 速度 | 小节 | 时长 | 文件 |
|---|---|---:|---:|---:|---|
| shop | 露珠铺子 · 标题、准备、补给 | 106 BPM | 12 | 27.170 秒 | [WAV](./tracks/shop.wav) · [MP3](./tracks/shop.mp3) |
| battle | 萤火巡游 · 常规波次 | 126 BPM | 20 | 38.095 秒 | [WAV](./tracks/battle.wav) · [MP3](./tracks/battle.mp3) |
| boss | 甲壳夜行曲 · 首领入场 | 144 BPM | 20 | 33.333 秒 | [WAV](./tracks/boss.wav) · [MP3](./tracks/boss.mp3) |

三首均为 4/4 拍。木琴和轻拨弦串起三段场景。准备阶段留出安静的呼吸，常规波次用低音和边鼓带动走位，首领阶段换成短弓弦乐、铜管和低鼓。默认增益 0.48，动作音效较密时建议 0.32–0.45。

## 如果只有游戏版

精简版可以省略 tracks 大文件。只要保留本目录原始的 `index.js`，三个循环都能恢复。恢复的音质取决于内嵌的 96 kb/s 音频。完整母带适合后续混音。

| 场景 | 做法 |
|---|---|
| 无工具 | 双击 `preview.html`。若缺少原始素材，页面下方会出现选择框，选同目录的 `index.js` 即可本地解码并下载循环 WAV。不会上传文件。 |
| 仅 Node.js | 在本目录运行 `node export.mjs`。默认生成 export 文件夹，包含三首可播放的 MP3 和 `loops.json`。文件带有首尾余量，循环范围按清单中的秒数设置。 |
| Node.js 和 FFmpeg | 运行 `node export.mjs restored --ffmpeg`，在 restored 文件夹中生成整小节 WAV 与预听用 MP3。也可在 `--ffmpeg` 后指定可执行文件的完整路径。首选 WAV 做采样准确的循环。 |

导出程序不会覆盖现有文件。重新运行时请更换目标目录。换过文件名、已经过二次打包或压缩改写的 JS 不保证可提取。

## 接入

```js
import { createMusic } from './music/index.js'

const ctx = new AudioContext()
const music = createMusic(ctx) // 或传入第二个参数 masterGain
startButton.addEventListener('click', async () => {
  await ctx.resume()
  music.setVolume(0.42)
  await music.play('battle')
})
// 重要阶段变化时调用即可
function onBossEnter() { void music.play('boss') }
function onShopOpen() { void music.play('shop') }
function onLeave() { music.stop() }
function onDestroy() { music.dispose() }
```

- 同一首连续调用不会重启。首次解码完成后用 300 毫秒交叉淡化切换。快速切换只接受最后一次选择，解码失败时旧曲继续。调用者可检查 `await music.play(id)` 的布尔结果。
- `preload(id)` 可在空闲时预解码，返回 Promise。解码失败时此方法会抛错。播放器按需缓存，三首全部展开约占 36 MiB（48 kHz 立体声）。场景永久卸载时调用 `dispose()` 释放引用。播放器不会关闭共享 AudioContext。
- 音量参数为线性增益 0–1。`stop()` 淡出后下次从头开始。需要保留进度且所有游戏声音共用独立 AudioContext 时，可由宿主统一调用 `ctx.suspend()` 和 `ctx.resume()`。
- 无渲染依赖、定时器或网络请求。音乐模块可由 esbuild 等打进离线文件。若直接从 file 协议打开网页，浏览器可能限制跨文件 ES 模块加载。试听页面只用本地 WAV，双击即可使用。
- Unity、Godot 或其他引擎优先导入 WAV，设为完整循环，不用再裁剪。MP3 方便预听和传输，部分播放器会在开头插入编码延迟。内嵌包已针对该问题做循环边缘补偿。

## 来源与维护

使用 Sound 根据三条独立的原创器乐描述生成演奏素材，没有输入参考游戏音频、已有曲目或外部采样。按波形周期核验速度，保留整数小节，对齐首尾并交叉混合，控制平均响度和峰值。tracks 下的 WAV 是 48 kHz / 16 位立体声循环母带，MP3 采用 LAME 可变码率。游戏版使用 96 kb/s，另在两端各加 144 毫秒的同曲循环余量。解码后按采样率精确截取一个周期，混合首尾 14 毫秒。曲目和游戏内容可分别更新。

1. 新增或替换曲目时，先准备等长循环 WAV。小节与速度决定帧数 `Math.round(48000 * 240 * bars / bpm)`。把新条目加入 `src/player.js` 的 tracks 和 `index.d.ts` 的 MusicCue。
2. 更新试听文件。可运行 `ffmpeg -i tracks/shop.wav -codec:a libmp3lame -q:a 2 tracks/shop.mp3`，已存在的文件需先确认替换。
3. 运行 `node pack.mjs` 或 `node pack.mjs <ffmpeg可执行文件路径>` 重建单文件包。仅重建需要 FFmpeg 与 libmp3lame。运行时无工具依赖。
4. 运行 `npm test` 检查封装同步、内嵌音频导出、长度、响度范围、循环接点、切歌与回收。精简版会跳过缺失的 WAV 母带检测。再试听至少一次跨循环和连续切歌。已在 Chrome 的 44.1 kHz 与 48 kHz AudioContext 检查解码和切歌。

独立预览页用浏览器原生播放器，个别浏览器会在 HTML 音频循环时短暂停顿。游戏使用 Web Audio 缓冲区循环。
