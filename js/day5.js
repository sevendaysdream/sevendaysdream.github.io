/* js/day5.js —— 《七日黄粱》第五日·灵台：古镜拭雾（牌阵正上方的古镜）
 *
 * 由 game.js 驱动：
 *   - 进入第五日记忆关：setup(canvas, 总组数) + reset()
 *   - 每次配对成功：onMatch(matchedCount) → 雾气消散一档、天空转晴一档（共 8 档）
 *   - 通关：onWin() → 雾气全散、倒影流下一滴泪、镜面浮现"我在这里。"、背景出现彩虹
 *   - stop()：离开关卡停止动画
 *
 * 设计原则：无 NPC、无对话、无失败惩罚。只有一面越来越清晰的镜子。
 */

let canvas = null;
let ctx = null;

const W = 340;
const H = 200;

/* 铜镜配色 */
const FRAME = '#8B7D6B';
const FRAME_DARK = '#5F5344';
const FRAME_LIGHT = '#A39584';
const SKIN = '#FDBCB4';
const HAIR = '#5D4037';
const EYE = '#2C2C2C';
const SHIRT = '#8B7D6B';
const TEAR = '#6BB8E8';

/* 配对进度 → 雾气浓度（8 档：0 对 100% 浓雾 → 8 对 0% 全清） */
const FOG_LEVELS = [1.0, 0.9, 0.75, 0.6, 0.45, 0.3, 0.15, 0.05, 0.0];
/* 配对进度 → 天空颜色（阴天灰 → 晴朗蓝） */
const SKY_COLORS = ['#888888', '#999999', '#AAAAAA', '#B8C6D2', '#B0C4DE', '#87CEEB', '#4A90D9', '#5AA0E0', '#6FB1EC'];

/* 16×16 像素倒影（1=肤色 2=头发 3=眼睛 4=上衣 0=透明） */
const REFLECTION_PIXELS = [
  [0, 0, 0, 0, 0, 2, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 2, 2, 2, 2, 2, 2, 2, 2, 0, 0, 0, 0],
  [0, 0, 0, 2, 2, 1, 1, 1, 1, 1, 1, 2, 2, 0, 0, 0],
  [0, 0, 0, 2, 1, 1, 1, 1, 1, 1, 1, 1, 2, 0, 0, 0],
  [0, 0, 0, 1, 1, 1, 3, 1, 1, 3, 1, 1, 1, 0, 0, 0],
  [0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0],
  [0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0],
  [0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0],
  [0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0],
  [0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0],
  [0, 0, 0, 0, 4, 4, 1, 1, 1, 1, 4, 4, 0, 0, 0, 0],
  [0, 0, 0, 0, 4, 4, 1, 1, 1, 1, 4, 4, 0, 0, 0, 0],
  [0, 0, 0, 0, 4, 4, 1, 1, 1, 1, 4, 4, 0, 0, 0, 0],
  [0, 0, 0, 0, 4, 4, 4, 4, 4, 4, 4, 4, 0, 0, 0, 0],
  [0, 0, 0, 0, 4, 4, 4, 4, 4, 4, 4, 4, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
];

const CELL = 7;                 // 像素格边长
const CHAR_W = 16 * CELL;       // 112
const GLASS = { x: 40, y: 52, w: 260, h: 132 };
const CHAR_X = GLASS.x + (GLASS.w - CHAR_W) / 2; // 114
const CHAR_Y = GLASS.y + (GLASS.h - CHAR_W) / 2; // 62
const EYE_COL = 6;              // 左眼像素列（流泪位置）

let matchedCount = 0;
let totalPairs = 8;
let win = false;
let tearStart = -1; // 通关触发时的帧号
let time = 0;
let rafId = null;

function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

/* ================= 对外接口 ================= */
export function setup(el, pairs) {
  canvas = el;
  ctx = el.getContext('2d');
  canvas.width = W;
  canvas.height = H;
  stop();
  totalPairs = pairs || 8;
  reset();
  loop();
}

export function reset() {
  matchedCount = 0;
  win = false;
  tearStart = -1;
}

/* 把已配对数映射到 0..8 档（按本关总组数均匀铺开；多波次时雾气逐波消散，不会第一波就散完） */
function currentTier() {
  if (!totalPairs) return 0;
  return Math.min(8, Math.round((matchedCount / totalPairs) * 8));
}

/* 配对成功：雾气消散一档、天空转晴一档 */
export function onMatch(count) {
  matchedCount = count;
}

/* 通关：雾气全散 + 泪滴 + "我在这里。" + 彩虹 */
export function onWin() {
  win = true;
  tearStart = time;
}

export function stop() {
  if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
}

/* ================= 动画循环 ================= */
function loop() {
  time++;
  render();
  rafId = requestAnimationFrame(loop);
}

function render() {
  if (!canvas || !ctx) return;
  ctx.clearRect(0, 0, W, H);
  drawSky();
  if (win) drawRainbow();
  drawMirror();
  drawReflection();
  drawFog();
  if (win) drawTear();
  if (win) drawWinText();
}

/* ================= 天空（随配对由阴转晴） ================= */
function drawSky() {
  const t = currentTier();
  const c = SKY_COLORS[t];
  const g = ctx.createLinearGradient(0, 0, 0, 48);
  g.addColorStop(0, c);
  g.addColorStop(1, '#D8E0EA');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 48);

  // 云层（配对越多云越薄越少）
  if (t < 6) {
    const alpha = Math.max(0.12, 0.5 - t * 0.05);
    ctx.fillStyle = 'rgba(255,255,255,' + alpha + ')';
    drawCloud(70, 14, 24);
    drawCloud(210, 10, 20);
    drawCloud(290, 24, 16);
  }

  // 配对 3 档起：云缝透出金光
  if (t >= 3) {
    const a = Math.min(0.55, (t - 2) * 0.14);
    ctx.fillStyle = 'rgba(255,236,170,' + a + ')';
    [130, 200, 160].forEach(function (cx) {
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx - 28, 48);
      ctx.lineTo(cx + 28, 48);
      ctx.closePath();
      ctx.fill();
    });
  }
}

function drawCloud(x, y, r) {
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.55, 0, 0, Math.PI * 2);
  ctx.ellipse(x + r * 0.7, y + r * 0.15, r * 0.7, r * 0.4, 0, 0, Math.PI * 2);
  ctx.ellipse(x - r * 0.7, y + r * 0.1, r * 0.6, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
}

/* 通关时：拱形彩虹（7 色，半透明，画在背景） */
function drawRainbow() {
  const colors = ['#FF0000', '#FF7F00', '#FFFF00', '#00E000', '#007FFF', '#8B00FF', '#C71585'];
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < colors.length; i++) {
    ctx.strokeStyle = colors[i];
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(170, 90, 44 + i * 5, Math.PI, 2 * Math.PI);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/* ================= 古镜（铜框 + 藤蔓纹） ================= */
function drawMirror() {
  const x = 28, y = 40, w = 284, h = 156;
  // 投影
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  roundRect(x + 3, y + 4, w, h, 18); ctx.fill();
  // 外框（铜色）
  const fg = ctx.createLinearGradient(x, y, x + w, y);
  fg.addColorStop(0, FRAME_DARK);
  fg.addColorStop(0.5, FRAME);
  fg.addColorStop(1, FRAME_DARK);
  ctx.fillStyle = fg;
  roundRect(x, y, w, h, 18); ctx.fill();
  // 内框（浅铜高光）
  const ig = ctx.createLinearGradient(x, y, x + w, y);
  ig.addColorStop(0, '#7A6D5C');
  ig.addColorStop(0.5, FRAME_LIGHT);
  ig.addColorStop(1, '#7A6D5C');
  ctx.fillStyle = ig;
  roundRect(x + 8, y + 8, w - 16, h - 16, 13); ctx.fill();

  // 藤蔓纹（沿上下框）
  ctx.strokeStyle = 'rgba(58, 74, 48, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= 5; i++) {
    const vx = x + 18 + i * ((w - 36) / 5);
    ctx.moveTo(vx, y + 11);
    ctx.quadraticCurveTo(vx - 5, y + 18, vx, y + 25);
    ctx.quadraticCurveTo(vx + 5, y + 32, vx, y + 39);
    ctx.moveTo(vx, y + h - 11);
    ctx.quadraticCurveTo(vx + 5, y + h - 18, vx, y + h - 25);
    ctx.quadraticCurveTo(vx - 5, y + h - 32, vx, y + h - 39);
  }
  ctx.stroke();
  // 小叶片点缀
  ctx.fillStyle = 'rgba(96, 118, 74, 0.7)';
  [0, 2, 4].forEach(function (i) {
    const vx = x + 18 + i * ((w - 36) / 5);
    ctx.beginPath(); ctx.ellipse(vx, y + 8, 3, 5, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(vx, y + h - 8, 3, 5, -0.5, 0, Math.PI * 2); ctx.fill();
  });

  // 镜面（玻璃）
  const gg = ctx.createLinearGradient(0, y + 12, 0, y + h - 12);
  gg.addColorStop(0, '#E2EAF2');
  gg.addColorStop(1, '#BFCBD9');
  ctx.fillStyle = gg;
  roundRect(x + 12, y + 12, w - 24, h - 24, 9); ctx.fill();
  // 镜面高光
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.moveTo(x + 26, y + 16);
  ctx.lineTo(x + 58, y + 16);
  ctx.lineTo(x + 26, y + 42);
  ctx.closePath();
  ctx.fill();
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* ================= 像素倒影 ================= */
function drawReflection() {
  const colors = { 1: SKIN, 2: HAIR, 3: EYE, 4: SHIRT };
  for (let r = 0; r < 16; r++) {
    for (let c = 0; c < 16; c++) {
      const v = REFLECTION_PIXELS[r][c];
      if (v === 0) continue;
      ctx.fillStyle = colors[v];
      ctx.fillRect(CHAR_X + c * CELL, CHAR_Y + r * CELL, CELL, CELL);
    }
  }
}

/* ================= 浓雾（随配对消散） ================= */
function drawFog() {
  const fog = FOG_LEVELS[currentTier()];
  if (fog <= 0) return;
  const g = ctx.createLinearGradient(0, GLASS.y, 0, GLASS.y + GLASS.h);
  g.addColorStop(0, 'rgba(255,255,255,' + (fog * 0.95) + ')');
  g.addColorStop(0.5, 'rgba(255,255,255,' + (fog * 0.7) + ')');
  g.addColorStop(1, 'rgba(255,255,255,' + (fog * 0.95) + ')');
  ctx.fillStyle = g;
  ctx.fillRect(GLASS.x, GLASS.y, GLASS.w, GLASS.h);
  // 流动的雾带
  ctx.fillStyle = 'rgba(255,255,255,' + (fog * 0.45) + ')';
  for (let i = 0; i < 4; i++) {
    const yy = GLASS.y + 18 + i * 32 + Math.sin(time * 0.02 + i * 1.3) * 4;
    ctx.beginPath();
    ctx.ellipse(GLASS.x + 40 + i * 60, yy, 74, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/* ================= 泪滴（通关，缓慢下落） ================= */
function drawTear() {
  const t = (time - tearStart) * 0.04; // 下落的像素格数
  const row = 4.4 + Math.min(t, 5.4);
  const x = CHAR_X + EYE_COL * CELL + 1;
  const y = CHAR_Y + row * CELL;
  const a = clamp(1.4 - t * 0.1, 0.4, 1);
  ctx.globalAlpha = a;
  ctx.fillStyle = TEAR;
  ctx.fillRect(x, y, 3, 5);
  ctx.globalAlpha = 1;
}

/* ================= 通关文字"我在这里。" ================= */
function drawWinText() {
  const p = clamp((time - tearStart) / 130, 0, 1); // ≈2 秒渐显
  ctx.globalAlpha = p;
  ctx.font = '600 22px "Noto Sans SC","PingFang SC",sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = HAIR;
  ctx.fillText('我在这里。', 180, GLASS.y + GLASS.h / 2);
  ctx.globalAlpha = 1;
}
