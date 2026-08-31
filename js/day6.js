/* js/day6.js —— 《七日黄粱》第六日·那一天：窗外桑葚树（牌阵正上方的木窗）
 *
 * 由 game.js 驱动：
 *   - 进入第六日记忆关：setup(canvas, 总组数) + reset()
 *   - 每次配对成功：onMatch(matchedCount) → 桑葚熟一分、天气转晴一档（共 8 档）
 *   - 通关：onWin() → 满树紫黑桑葚依次发光、月光皎洁、浮现"🍇 桑葚熟了。你来了。"
 *   - stop()：离开关卡停止动画
 *
 * 设计原则：无失败惩罚。只有窗外一棵越来越熟的桑葚树。
 */

let canvas = null;
let ctx = null;

const W = 360;
const H = 180;

const WOOD = '#8B7355';      // 木窗框
const WOOD_DARK = '#6B5640';
const TRUNK = '#5D4037';     // 树干
const HAIR = '#5D4037';

/* 配对进度 → 各档状态 */
const FRUIT_COUNT = [0, 0, 1, 2, 3, 5, 6, 7, 8];                       // 果实数量（青→紫黑）
const BERRY_COLORS = [null, null, '#7CB342', '#8BC34A', '#D4A373', '#D32F2F', '#8E24AA', '#4A148C', '#4A148C'];
const RAIN_LEVEL = [1, 0.85, 0.7, 0.55, 0.4, 0.25, 0.12, 0, 0];        // 雨量
const SKY_TOP = ['#1A1A2E', '#1A1A2E', '#1F2040', '#23234A', '#2A2A54', '#312B5C', '#3A2E66', '#4A3570', '#4A3570'];
const SKY_BOTTOM = ['#2D3561', '#2D3561', '#333B68', '#3A4272', '#454D7E', '#52598C', '#62699C', '#7A6FB0', '#8A7CBE'];

/* 枝头 8 个果实位置 */
const FRUIT_SPOTS = [
  { x: 150, y: 78 }, { x: 208, y: 74 }, { x: 128, y: 92 }, { x: 232, y: 92 },
  { x: 164, y: 104 }, { x: 208, y: 108 }, { x: 138, y: 114 }, { x: 196, y: 124 }
];

let matchedCount = 0;
let totalPairs = 8;
let win = false;
let winStart = -1; // 通关触发帧号
let time = 0;
let rafId = null;
let drops = [];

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
  winStart = -1;
  drops = [];
}

/* 把已配对数映射到 0..8 档（按本关总组数均匀铺开；多波次时桑葚逐波成熟，不会第一波就熟透） */
function currentTier() {
  if (!totalPairs) return 0;
  return Math.min(8, Math.round((matchedCount / totalPairs) * 8));
}

/* 配对成功：桑葚熟一分、天气转晴一档 */
export function onMatch(count) {
  matchedCount = count;
}

/* 通关：满树紫黑桑葚发光、月光皎洁、"桑葚熟了。" */
export function onWin() {
  win = true;
  winStart = time;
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
  if (currentTier() >= 7) drawMoon();
  drawClouds();
  drawRain();
  drawTree();
  drawFruits();
  if (win) drawWinGlow();
  drawWindowFrame();
  if (win) drawWinText();
}

/* ================= 窗外天空 ================= */
function drawSky() {
  const t = currentTier();
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, SKY_TOP[t]);
  g.addColorStop(1, SKY_BOTTOM[t]);
  ctx.fillStyle = g;
  ctx.fillRect(4, 4, W - 8, H - 8);
}

/* 月亮（配对 7 档起，右上角） */
function drawMoon() {
  const t = currentTier();
  const bright = t === 8 ? 0.9 : 0.6;
  const mx = 286, my = 40;
  const glow = ctx.createRadialGradient(mx, my, 2, mx, my, 34);
  glow.addColorStop(0, 'rgba(255,240,190,' + (0.5 * bright) + ')');
  glow.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(mx, my, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,244,200,' + bright + ')';
  ctx.beginPath(); ctx.arc(mx, my, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(220,205,160,0.6)';
  ctx.beginPath(); ctx.arc(mx - 5, my - 3, 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(mx + 5, my + 4, 3, 0, Math.PI * 2); ctx.fill();
}

/* 云层：初始厚，配对多后裂开露出月亮 */
function drawClouds() {
  const t = currentTier();
  const alpha = t >= 7 ? 0.12 : Math.max(0.12, 0.82 - t * 0.09);
  ctx.fillStyle = 'rgba(70, 70, 100,' + alpha + ')';
  drawCloudBlob(70, 34, 42);
  drawCloudBlob(250, 26, 48);
  drawCloudBlob(175, 20, 34);
  // 配对 5 次起：云缝透出月光
  if (t >= 5) {
    ctx.fillStyle = 'rgba(255,240,190,' + Math.min(0.35, (t - 4) * 0.1) + ')';
    ctx.beginPath();
    ctx.moveTo(150, 0); ctx.lineTo(212, 0); ctx.lineTo(194, 30); ctx.lineTo(168, 30);
    ctx.closePath(); ctx.fill();
  }
}

function drawCloudBlob(x, y, r) {
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.4, 0, 0, Math.PI * 2);
  ctx.ellipse(x - r * 0.6, y + 6, r * 0.6, r * 0.3, 0, 0, Math.PI * 2);
  ctx.ellipse(x + r * 0.6, y + 8, r * 0.7, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
}

/* 雨：配对越多雨越小（6 档后基本停，7 档后完全停） */
function drawRain() {
  const t = currentTier();
  const level = RAIN_LEVEL[t];
  if (level <= 0) { drops = []; return; }
  const spawn = Math.floor(level * 5);
  for (let i = 0; i < spawn; i++) {
    drops.push({
      x: 10 + Math.random() * (W - 20),
      y: 8 + Math.random() * 20,
      len: 6 + Math.random() * 6,
      spd: 6 + Math.random() * 4
    });
  }
  ctx.strokeStyle = 'rgba(200,210,235,0.55)';
  ctx.lineWidth = 1;
  drops = drops.filter(function (d) {
    d.y += d.spd;
    d.x -= 1;
    if (d.y > H - 8) return false;
    ctx.beginPath();
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - 1.5, d.y + d.len);
    ctx.stroke();
    return true;
  });
}

/* ================= 桑葚树 ================= */
function drawTree() {
  const t = currentTier();
  const bx = 180;
  // 树干 + 枝杈
  ctx.strokeStyle = TRUNK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(bx, H - 8);
  ctx.lineTo(bx - 2, 120);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(bx - 2, 132);
  ctx.lineTo(bx - 34, 104);
  ctx.moveTo(bx - 2, 126);
  ctx.lineTo(bx + 32, 102);
  ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(bx - 32, 106);
  ctx.lineTo(bx - 50, 90);
  ctx.moveTo(bx + 30, 104);
  ctx.lineTo(bx + 50, 88);
  ctx.moveTo(bx - 2, 124);
  ctx.lineTo(bx + 4, 96);
  ctx.stroke();

  // 树冠（配对 1 次起长出叶子）
  if (t === 0) return;
  const a = Math.min(0.85, 0.35 + t * 0.08);
  ctx.fillStyle = 'rgba(72, 130, 74,' + a + ')';
  ctx.beginPath();
  ctx.arc(bx, 92, 34, 0, Math.PI * 2);
  ctx.arc(bx - 26, 100, 24, 0, Math.PI * 2);
  ctx.arc(bx + 26, 98, 25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(96, 160, 96,' + Math.min(0.7, a * 0.9) + ')';
  ctx.beginPath();
  ctx.arc(bx - 8, 84, 24, 0, Math.PI * 2);
  ctx.arc(bx + 12, 88, 22, 0, Math.PI * 2);
  ctx.fill();
}

/* 果实：从无到有、从青到紫黑 */
function drawFruits() {
  const t = currentTier();
  const count = FRUIT_COUNT[t];
  if (count === 0) return;
  const color = BERRY_COLORS[t];
  for (let i = 0; i < count; i++) {
    const s = FRUIT_SPOTS[i];
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.arc(s.x - 1, s.y - 1, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

/* ================= 通关特效 ================= */
function drawWinGlow() {
  const p = (time - winStart) / 60; // 每秒一颗依次发光
  const flashIdx = Math.floor(p) % 8;
  const pulse = (Math.sin((time - winStart) * 0.12) + 1) / 2; // 0..1 心跳脉动
  // 8 颗果实依次闪烁，最后全亮
  for (let i = 0; i < 8; i++) {
    const s = FRUIT_SPOTS[i];
    const on = (i === flashIdx) || (p > 6);
    if (on) {
      const glow = ctx.createRadialGradient(s.x, s.y, 1, s.x, s.y, 12);
      glow.addColorStop(0, 'rgba(255,220,120,0.9)');
      glow.addColorStop(1, 'rgba(255,220,120,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(s.x, s.y, 12, 0, Math.PI * 2); ctx.fill();
    }
  }
  // 最上面的果实微微脉动（像心跳）
  const top = FRUIT_SPOTS[0];
  ctx.fillStyle = '#4A148C';
  ctx.beginPath(); ctx.arc(top.x, top.y, 5 + pulse * 2, 0, Math.PI * 2); ctx.fill();
  // 满树微光
  const g = ctx.createRadialGradient(180, 100, 10, 180, 100, 82);
  g.addColorStop(0, 'rgba(255,230,150,0.28)');
  g.addColorStop(1, 'rgba(255,230,150,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(180, 100, 82, 0, Math.PI * 2); ctx.fill();
}

/* 通关文字：画面中央浮现 */
function drawWinText() {
  const p = clamp((time - winStart) / 90, 0, 1); // ≈1.5s 渐显
  ctx.globalAlpha = p;
  ctx.font = '700 20px "Noto Sans SC","PingFang SC",sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFE9C7';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 6;
  ctx.fillText('🍇 桑葚熟了。', 180, 96);
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
}

/* ================= 木窗框（画在最上层） ================= */
function drawWindowFrame() {
  ctx.strokeStyle = WOOD;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, W - 8, H - 8);
  ctx.strokeStyle = WOOD_DARK;
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, W - 8, H - 8);
  // 中梃（十字）
  ctx.fillStyle = WOOD;
  ctx.fillRect(W / 2 - 4, 4, 8, H - 8);
  ctx.fillRect(4, H / 2 - 4, W - 8, 8);
  ctx.fillStyle = WOOD_DARK;
  ctx.fillRect(W / 2 - 4, 4, 2, H - 8);
  ctx.fillRect(4, H / 2 - 4, W - 8, 2);
  // 窗台
  ctx.fillStyle = WOOD_DARK;
  ctx.fillRect(0, H - 5, W, 6);
}
