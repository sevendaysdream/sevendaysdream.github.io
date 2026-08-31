/* js/audio.js
 * 游戏音频引擎。
 *
 * 背景音乐按"日"组织：每天独立一个音频文件（assets/audio/first.mp3、second.mp3 …），
 * 通过 setBgm() 按日切换；交互音效为 Web Audio 实时合成（第一日主题），
 * 后续每日可各自扩展音效主题。
 *
 * 背景音乐播放策略（按优先级）：
 *   1. Web Audio 解码（decodeAudioData）→ BufferSource + 音量包络；
 *   2. HTMLAudioElement 原生播放 → 变速改变音高；
 *   3. 合成音兜底（仅当素材完全不可用时）。
 */
// 默认背景音乐 = 首页 home.mp3（选关页播放）；进关卡后按日切换（first/second/…）
const DEFAULT_AUDIO_SOURCES = [
  'assets/audio/home.mp3'
];
const FALLBACK_BASE_FREQ = 659.25; // E5，合成音兜底的基础音高

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.buffer = null;
    this.src = null;          // 实际可用的素材地址
    this.muted = false;
    this.ready = false;       // 素材是否可用（任一播放路径）
    this.useBuffer = false;   // 走 decodeAudioData 路径
    this.unlocked = false;
    this.pendingBGM = false;  // 用户手势先于素材就绪时，素材就绪后自动补开 BGM
    // 背景音乐（按日切换）
    this.bgmPath = DEFAULT_AUDIO_SOURCES[0]; // 当前日期 BGM（默认第一日）
    this.audioSources = DEFAULT_AUDIO_SOURCES.slice();
    this.bgmEl = null;
    this.bgmVol = 0.15; // 背景压低声，给交互音效留出空间
    this.bgmFade = null;
    this.noiseBuffer = null; // 白噪声缓冲，用于交互音效质感
  }

  /* 初始化：创建音频上下文并加载默认（第一日）背景音乐素材 */
  async init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.8;
      this.master.connect(this.ctx.destination);
      this.noiseBuffer = this.makeNoiseBuffer();
    }

    await this.loadSource();

    this.resume();
    // 若用户手势已触发 BGM 需求，素材就绪后立即补开
    if (this.pendingBGM && this.ready) {
      this.pendingBGM = false;
      this.startBGM();
    }
  }

  /* 加载当前 audioSources：解码优先，<audio> 原生播放兜底 */
  async loadSource() {
    // 1) 逐个源尝试 Web Audio 解码
    if (this.ctx) {
      for (const src of this.audioSources) {
        try {
          const res = await fetch(src);
          if (!res.ok) throw new Error('HTTP ' + res.status);
          const ab = await res.arrayBuffer();
          this.buffer = await this.ctx.decodeAudioData(ab);
          this.src = src;
          this.useBuffer = true;
          this.ready = true;
          console.log('[audio] 解码成功（Web Audio 路径）：' + src);
          break;
        } catch (e) {
          console.warn('[audio] 解码失败：' + src, (e && e.message) || e);
        }
      }
    }

    // 2) 逐个源探测 <audio> 原生播放
    if (!this.useBuffer) {
      for (const src of this.audioSources) {
        if (await this.probeElement(src)) {
          this.src = src;
          this.ready = true;
          console.log('[audio] 使用 <audio> 原生播放素材：' + src);
          break;
        }
      }
      if (!this.ready) {
        console.log('[audio] 素材不可用，启用合成音兜底');
      }
    }
  }

  /* 切换某一天的背景音乐素材（按日命名：first.mp3 / second.mp3 ...）。
   * 同一天重复调用不重新加载；换天时停旧 BGM、加载新源并自动续播。 */
  async setBgm(path) {
    if (!path || path === this.bgmPath) return; // 同一个素材，无需处理
    this.bgmPath = path;
    this.stopBGM(true); // 立即停止并移除旧元素，保证同时只播一首
    this.audioSources = [path];
    this.ready = false;
    this.useBuffer = false;
    await this.loadSource();
    // 已在游戏中且素材就绪 → 立即补开新素材的 BGM
    if (this.unlocked && this.ready && !this.muted) {
      this.startBGM();
    }
  }

  /* 探测 <audio> 能否加载指定素材 */
  probeElement(src) {
    return new Promise((resolve) => {
      const a = new Audio(src);
      let done = false;
      const finish = (ok) => {
        if (done) return;
        done = true;
        resolve(ok);
      };
      a.onerror = () => finish(false);
      a.oncanplay = () => finish(true);
      a.onloadeddata = () => finish(true);
      a.load();
      setTimeout(() => finish(false), 4000);
    });
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  /* 首次用户手势：解锁音频并开启背景音乐 */
  unlock() {
    this.resume();
    if (!this.unlocked) {
      this.unlocked = true;
      this.startBGM();
    }
  }

  /* 全局静音开关：关 → 立即停止并移除背景音乐；开 → 播放当前素材 */
  setMuted(m) {
    this.muted = m;
    if (m) this.stopBGM(true); // 立即停，确保关闭后没有任何音乐在放
    else this.startBGM();
  }

  /* ============ 播放核心 ============ */
  /* rate 变速（1 = 原始音高）；vol 音量；when 延迟秒；tail 听感时长（秒） */
  playChime(rate = 1, vol = 0.5, when = 0, tail = 1.4) {
    if (this.muted) return;

    // <audio> 原生路径
    if (!this.useBuffer) {
      if (!this.ready) {
        this.synthChime(rate, vol, when); // 素材不可用 → 合成音
        return;
      }
      this.playElementChime(rate, vol, tail, when);
      return;
    }

    // BufferSource 路径（带音量包络，tail 内淡出）
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime + when + 0.01;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.setValueAtTime(vol, t + Math.max(0.12, tail - 0.35));
    g.gain.exponentialRampToValueAtTime(0.0001, t + tail);
    g.connect(this.master);

    const src = this.ctx.createBufferSource();
    src.buffer = this.buffer;
    src.playbackRate.value = rate;
    src.connect(g);
    src.start(t);
    src.stop(t + tail + 0.05);
  }

  /* <audio> 原生播放：每次 new Audio，可重叠；volume 线性淡出实现 tail */
  playElementChime(rate, vol, tail, when) {
    const srcUrl = this.src;
    const startAt = () => {
      const a = new Audio(srcUrl);
      a.preload = 'auto';
      a.playbackRate = rate;
      a.volume = vol;
      a.play().catch(function () { /* 素材/手势受限则静默 */ });

      const start = performance.now();
      const fadeMs = tail * 1000;
      const iv = setInterval(function () {
        const p = (performance.now() - start) / fadeMs;
        if (p >= 1 || a.ended) {
          clearInterval(iv);
          try { a.pause(); } catch (e) { /* ignore */ }
        } else {
          a.volume = vol * (1 - p);
        }
      }, 80);
    };
    if (when > 0) setTimeout(startAt, when * 1000);
    else startAt();
  }

  /* 合成音兜底（素材完全不可用时） */
  synthChime(rate, vol, when) {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime + when + 0.01;
    const dur = 1.8 / rate;
    const base = FALLBACK_BASE_FREQ * rate;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(this.master);

    [
      [base, 1.0],
      [base * 2.01, 0.35],
      [base * 2.76, 0.18]
    ].forEach(function (part) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = part[0];
      const g2 = this.ctx.createGain();
      g2.gain.value = part[1] * vol;
      osc.connect(g2);
      g2.connect(g);
      osc.start(t);
      osc.stop(t + dur);
    }, this);
  }

  /* ============ 交互反馈音：点击"沙哒" / 配对"沙沙" ============ */
  /* 白噪声缓冲（短，供"沙"的质感使用） */
  makeNoiseBuffer() {
    if (!this.ctx) return null;
    const len = Math.floor(this.ctx.sampleRate * 0.4);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  /* 柔和"沙"：带通噪声短促下滑，轻柔不尖锐 */
  softSwish(vol, when, dur, fStart, fEnd) {
    if (!this.ctx || !this.master || !this.noiseBuffer) return;
    const t = this.ctx.currentTime + (when || 0) + 0.01;
    const d = dur || 0.13;
    const fs = fStart || 2400;
    const fe = fEnd || 1100;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    n.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(fs, t);
    f.frequency.exponentialRampToValueAtTime(fe, t + d);
    f.Q.value = 0.9;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.018); // 柔和起音
    g.gain.setValueAtTime(vol, t + d * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    n.connect(f);
    f.connect(g);
    g.connect(this.master);
    n.start(t);
    n.stop(t + d + 0.02);
  }

  /* 软"哒"：短促低频木质感轻敲（牌面轻碰/落下的感觉） */
  softTap(vol, when, freq) {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime + (when || 0) + 0.01;
    const f0 = freq || 520;
    const dur = 0.06;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f0 * 0.6, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.004); // 快速起音（"哒"的脆）
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);

    // 一点点"哒"的噪声质
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 900;
      f.Q.value = 1.2;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.linearRampToValueAtTime(vol * 0.4, t + 0.002);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
      n.connect(f);
      f.connect(ng);
      ng.connect(this.master);
      n.start(t);
      n.stop(t + 0.05);
    }
  }

  /* 橡皮擦的"嗤嗤"：几段短促的摩擦噪声，像橡皮在纸上擦 */
  eraserRub(vol, when, strokes) {
    if (!this.ctx || !this.master || !this.noiseBuffer) return;
    const t = this.ctx.currentTime + (when || 0) + 0.01;
    const n = strokes || 3;
    const gap = 0.2; // 每擦一下的间隔，稍紧凑但不急促
    for (let i = 0; i < n; i++) {
      const t0 = t + i * gap;
      const f0 = 1100 + Math.random() * 900; // 1.1k~2k 随机带通中心
      const dur = 0.12;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = f0;
      f.Q.value = 1.6; // 略共振，橡皮摩擦的"嗤"质感
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.02);
      g.gain.setValueAtTime(vol, t0 + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f);
      f.connect(g);
      g.connect(this.master);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    }
  }

  playFlip() { // 翻牌："沙哒"
    this.softSwish(0.36, 0, 0.13);
    this.softTap(0.3, 0.07);
  }

  playClick() { // 点按：更轻的"沙哒"
    this.softSwish(0.28, 0, 0.1);
    this.softTap(0.24, 0.05);
  }

  playLevelStart() { /* 进入关卡：静音（按需求不播音效） */ }

  playMatch() { // 配对成功：稍等片刻（0.5 s）再放橡皮擦"嗤嗤嗤"
    this.eraserRub(0.42, 0.5, 3);
  }

  playFail() { // 失误：低缓的"沙哒"（像牌没翻开）
    this.softSwish(0.32, 0, 0.2, 1500, 650);
    this.softTap(0.26, 0.14, 330);
  }

  playWin() { // 常见通关音效：上行大调琶音（明亮欢快）
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      setTimeout(() => this.winNote(f, 0.32, i === 3 ? 0.5 : 0.26), i * 135);
    });
  }

  /* 通关音效单音：三角波 + 八度泛音，清脆明亮 */
  winNote(freq, vol, dur) {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime + 0.01;
    const o = this.ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);

    const o2 = this.ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = freq * 2;
    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.0001, t);
    g2.gain.linearRampToValueAtTime(vol * 0.3, t + 0.01);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.8);
    o2.connect(g2);
    g2.connect(this.master);
    o2.start(t);
    o2.stop(t + dur + 0.02);
  }

  /* ============ 第二日·浮金城 音效（与 day2.html 一致） ============ */
  /* 时钟"嗒"：点击卡片声（方波 1800Hz，短促） */
  playDay2Flip() {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'square'; o.frequency.value = 1800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + 0.06);
  }
  /* 配对成功：双响（880 → 1174，三角波） */
  playDay2Match() {
    if (!this.ctx || !this.master) return;
    [880, 1174].forEach((f, i) => {
      setTimeout(() => {
        const o = this.ctx.createOscillator();
        o.type = 'triangle'; o.frequency.value = f;
        const g = this.ctx.createGain();
        const t = this.ctx.currentTime;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.25, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
        o.connect(g); g.connect(this.master);
        o.start(t); o.stop(t + 0.4);
      }, i * 110);
    });
  }
  /* 配对失败：低音（锯齿 130Hz） */
  playDay2Fail() {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth'; o.frequency.value = 130;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.2, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + 0.45);
  }

  /* ============ 第三日·歌者号 音效（星空 / 回声主题） ============ */
  /* 翻牌：空灵的"叮"（双正弦泛音，带一点回声感） */
  playDay3Flip() {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    [1200, 1800].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'sine'; o.frequency.value = f;
      const g = this.ctx.createGain();
      const t0 = t + i * 0.05;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.16, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.3);
      o.connect(g); g.connect(this.master);
      o.start(t0); o.stop(t0 + 0.35);
    });
  }
  /* 配对成功：遥远的钟声"回声"（E5 → G5，慢衰减） */
  playDay3Match() {
    if (!this.ctx || !this.master) return;
    [659.25, 783.99].forEach((f, i) => {
      setTimeout(() => {
        const o = this.ctx.createOscillator();
        o.type = 'sine'; o.frequency.value = f;
        const g = this.ctx.createGain();
        const t = this.ctx.currentTime;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.22, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
        o.connect(g); g.connect(this.master);
        o.start(t); o.stop(t + 1.0);
      }, i * 160);
    });
  }
  /* 配对失败：低沉的太空"嗡"（正弦 110Hz，很短） */
  playDay3Fail() {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sine'; o.frequency.value = 110;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + 0.55);
  }

  /* ============ 第四日·永夜都 音效（颂歌 / 玻璃 / 血书主题） ============ */
  /* 翻牌：金色硬币"叮"（明亮三角波 + 一点泛音闪烁） */
  playDay4Flip() {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    [1318.5, 1975.5].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'triangle'; o.frequency.value = f;
      const g = this.ctx.createGain();
      const t0 = t + i * 0.03;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.16, t0 + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
      o.connect(g); g.connect(this.master);
      o.start(t0); o.stop(t0 + 0.25);
    });
  }
  /* 配对成功：颂歌的"金色回响"（B5 → E6，慢衰减，庄严） */
  playDay4Match() {
    if (!this.ctx || !this.master) return;
    [987.77, 1318.5].forEach((f, i) => {
      setTimeout(() => {
        const o = this.ctx.createOscillator();
        o.type = 'sine'; o.frequency.value = f;
        const g = this.ctx.createGain();
        const t = this.ctx.currentTime;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.22, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.0);
        o.connect(g); g.connect(this.master);
        o.start(t); o.stop(t + 1.1);
      }, i * 170);
    });
  }
  /* 配对失败：沉闷的"闷响"（锯齿 150Hz，短促，像金箔裂开） */
  playDay4Fail() {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(70, t + 0.25);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.2, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + 0.35);
  }
  /* 玻璃破碎（颂歌"融化"为血书时）：多段短促高频碎裂 + 噪声尖刺 */
  playDay4Crack() {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const n = 9;
    for (let i = 0; i < n; i++) {
      const t0 = t + i * 0.016 + Math.random() * 0.02;
      const f = 2200 + Math.random() * 3800;
      const dur = 0.06 + Math.random() * 0.12;
      const o = this.ctx.createOscillator();
      o.type = Math.random() < 0.5 ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(f, t0);
      o.frequency.exponentialRampToValueAtTime(f * 0.5, t0 + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.14 + Math.random() * 0.12, t0 + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(this.master);
      o.start(t0); o.stop(t0 + dur + 0.02);
    }
    if (this.noiseBuffer) {
      const nb = this.ctx.createBufferSource();
      nb.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'highpass'; f.frequency.value = 3000;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.2, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      nb.connect(f); f.connect(g); g.connect(this.master);
      nb.start(t); nb.stop(t + 0.32);
    }
  }

  /* ============ 背景音乐（保证同时只播放一首） ============ */
  startBGM(vol) {
    if (this.muted) return;
    if (!this.ready) {
      this.pendingBGM = true; // 素材未就绪，就绪后自动补开
      return;
    }
    if (vol != null) this.bgmVol = vol;
    // 已在播放同一元素则保持（可能正在淡入淡出）
    if (this.bgmEl && !this.bgmEl.paused) {
      this.fadeBGM(this.bgmVol, this.bgmEl);
      return;
    }
    // 清理可能残留的旧元素，确保同一时间只有一首在放
    this.removeBgmEl();
    const el = new Audio(this.src);
    el.loop = true;
    el.preload = 'auto';
    // 挂到 DOM：更稳定，且便于调试（无控制条，不占布局）
    el.setAttribute('style', 'display:none');
    document.body.appendChild(el);
    this.bgmEl = el;
    el.volume = 0;
    el.play().catch(function () { /* 手势/加载受限则静默，下次再试 */ });
    this.fadeBGM(this.bgmVol, el);
  }

  /* 移除当前背景音乐元素（暂停并从 DOM 移除） */
  removeBgmEl() {
    if (this.bgmEl) {
      try { this.bgmEl.pause(); } catch (e) { /* ignore */ }
      try { this.bgmEl.remove(); } catch (e) { /* ignore */ }
      this.bgmEl = null;
    }
  }

  /* 停止背景音乐：immediate=true 立即停止移除；否则淡出后移除
   * （捕获当前元素，避免淡出完成时误删已切换的新元素） */
  stopBGM(immediate) {
    const el = this.bgmEl;
    if (!el) return;
    if (immediate) {
      this.removeBgmEl();
      return;
    }
    this.fadeBGM(0, el, () => {
      if (this.bgmEl === el) this.removeBgmEl();
    });
  }

  /* 背景音乐变速（第二日：监管者逼近时加速，制造紧张感） */
  setBgmRate(rate) {
    if (this.bgmEl) this.bgmEl.playbackRate = rate;
  }

  /* 音量淡入/淡出（针对指定元素 el，避免切换期间误改新元素） */
  fadeBGM(target, el, done) {
    if (!el) {
      if (done) done();
      return;
    }
    clearInterval(this.bgmFade);
    this.bgmFade = setInterval(() => {
      const cur = el.volume;
      const next = cur + (target > cur ? 0.02 : -0.02);
      el.volume = Math.max(0, Math.min(target, next));
      if (Math.abs(el.volume - target) < 0.025) {
        clearInterval(this.bgmFade);
        this.bgmFade = null;
        if (done) done();
      }
    }, 100);
  }
}
