/* js/day3.js —— 《七日黄粱》第三日·歌者号：舷窗星海 + 莫斯密码发信
 *
 * 与 game.js 分离，保持与第一日/第二日相同的多文件结构。
 * 由 game.js 驱动：
 *   - setup(canvas, message)：设置舷窗星海画布与本次航程的莫斯消息
 *     （消息字母数 = 本关总组数，配对一组发送一个字母的莫斯码）
 *   - onMatch()：配对成功 → 星海推进一格 + 返回该字母的莫斯码（. / -）
 *   - onWin()：消息全部发送 → 信号化作层层光环发向宇宙
 *   - stop()：离开关卡时停止星海动画
 *
 * 无时限、不失败：这是一段独自漂流的航程——没有日出，也没有日落。
 */

let canvas = null;
let ctx = null;

const W = 360;
const H = 130;
const SHIP_X = 58;
const SHIP_Y = H - 30;

/* 国际莫斯电码表（A–Z） */
const MORSE = {
  A: '.-',    B: '-...',  C: '-.-.',  D: '-..',   E: '.',
  F: '..-.',  G: '--.',   H: '....',  I: '..',    J: '.---',
  K: '-.-',   L: '.-..',  M: '--',    N: '-.',    O: '---',
  P: '.--.',  Q: '--.-',  R: '.-.',   S: '...',   T: '-',
  U: '..-',   V: '...-',  W: '.--',   X: '-..-',  Y: '-.--',
  Z: '--..'
};

/* 航行中掠过的无人星球（海洋 / 荒漠 / 镜面） */
const PLANETS = [
  { name: '海洋星', color: '#1E6FB8', accent: '#5CB8E8' },
  { name: '荒漠星', color: '#C9A06B', accent: '#E9CEA0' },
  { name: '镜面星', color: '#9FB4C7', accent: '#EAF4FF' }
];

/* 像素飞船 */
const SHIP = [
  '......T..',
  '......T..',
  '.....EE..',
  '....EEEE.',
  '..EEBBEE.',
  '.EBBBBBBE',
  'EBBBBBBBE',
  'WBBBBBBBW',
  'WBBBBBBBW',
  '.BBBBBBB.',
  '..BBBBB..',
  '..OOOOO..',
  '...OOO...'
];
const SHIP_PAL = { T: '#EAF6FF', E: '#8FA8C8', B: '#5B7A99', W: '#D9EEFF', O: '#FFB347' };
const PPU = 3;

/* 星海状态 */
let message = '';
let sent = 0;
let stars = [];
let signalRings = [];
let planetIdx = -1;
let planetX = W + 60;
let shipHop = 0;
let sendBoost = 0;   // 消息发送后星海加速
let time = 0;
let rafId = null;

function genStars() {
  const arr = [];
  for (let i = 0; i < 110; i++) {
    arr.push({
      x: Math.random() * W,
      y: Math.random() * (H - 6),
      s: Math.random() < 0.15 ? 2 : 1,
      tw: Math.random() * Math.PI * 2,
      speed: 0.12 + Math.random() * 0.4
    });
  }
  return arr;
}

const NEBULA = [
  { x: 90,  y: 24,  r: 62, color: 'rgba(118,84,220,0.12)' },
  { x: 300, y: 66,  r: 74, color: 'rgba(44,140,205,0.12)' },
  { x: 200, y: 104, r: 52, color: 'rgba(222,90,168,0.07)' }
];

function drawSprite(px, grid, pal, x, y, ppu) {
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      const k = grid[r][c];
      if (!k || k === '.') continue;
      px.fillStyle = pal[k] || '#000';
      px.fillRect(x + c * ppu, y + r * ppu, ppu, ppu);
    }
  }
}

/* ================= 对外接口 ================= */
export function setup(el, msg) {
  canvas = el;
  ctx = el.getContext('2d');
  canvas.width = W;
  canvas.height = H;
  message = (msg || '').toUpperCase();
  stop();
  reset();
  stars = genStars();
  loop();
}

export function reset() {
  sent = 0;
  shipHop = 0;
  signalRings = [];
  planetIdx = -1;
  planetX = W + 60;
  sendBoost = 0;
}

/* 配对成功：返回该字母的莫斯码，并把航程推进一格 */
export function onMatch() {
  const total = message.length;
  const i = sent;
  if (i >= total) return { done: true, char: '', morse: '', sent, total };
  const ch = message[i];
  sent = i + 1;

  shipHop = -5;
  // 航程推进 → 掠过新的星球
  const newIdx = Math.min(PLANETS.length - 1, Math.floor((sent / Math.max(1, total)) * PLANETS.length));
  if (newIdx !== planetIdx) {
    planetIdx = newIdx;
    planetX = W + 60;
  }
  // 天线发出一圈信号脉冲
  signalRings.push({ x: SHIP_X + 6, y: SHIP_Y - 46, r: 4, alpha: 0.9 });

  return { done: sent >= total, char: ch, morse: MORSE[ch] || '', sent, total };
}

/* 消息全部发送：层层光环涌向宇宙 */
export function onWin() {
  sendBoost = 1.6;
  for (let i = 0; i < 7; i++) {
    signalRings.push({
      x: SHIP_X + 6, y: SHIP_Y - 46,
      r: 6 + i * 11, alpha: 0.85 - i * 0.09
    });
  }
}

export function stop() {
  if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
}

/* ================= 星海动画 ================= */
function loop() {
  time += 1;
  render();
  rafId = requestAnimationFrame(loop);
}

function render() {
  if (!canvas || !ctx) return;
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#151B3E');
  sky.addColorStop(1, '#070811');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // 星云缓慢流动
  const t = time * 0.02;
  NEBULA.forEach(function (n) {
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    g.addColorStop(0, n.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(n.x + Math.sin(t) * 6, n.y + Math.cos(t) * 3, n.r, 0, Math.PI * 2);
    ctx.fill();
  });

  // 星星：缓缓左漂 + 闪烁（消息发送后加速）
  sendBoost += (0 - sendBoost) * 0.02;
  stars.forEach(function (st) {
    st.x -= st.speed * (0.7 + sendBoost);
    if (st.x < -2) { st.x = W + 2; st.y = Math.random() * (H - 6); }
    const tw = 0.5 + 0.5 * Math.sin(time * 0.05 + st.tw);
    ctx.globalAlpha = 0.3 + tw * 0.65;
    ctx.fillStyle = st.s > 1 ? '#E6F4FF' : '#BBD4FF';
    ctx.fillRect(st.x, st.y, st.s, st.s);
  });
  ctx.globalAlpha = 1;

  drawPlanet();
  drawRings();

  // 飞船轻浮 + 配对时的小跳跃
  shipHop = shipHop < 0 ? Math.min(0, shipHop + 2) : 0;
  const bob = Math.sin(time * 0.03) * 2;
  drawSprite(ctx, SHIP, SHIP_PAL, SHIP_X - 15, SHIP_Y - 42 + shipHop + bob, PPU);
}

function drawPlanet() {
  if (planetIdx < 0) return;
  const p = PLANETS[planetIdx];
  planetX -= 0.35;
  if (planetX < -90) planetX = W + 60;
  const x = planetX, y = 30, r = 24;

  // 大气光晕
  ctx.fillStyle = 'rgba(120,160,255,0.10)';
  ctx.beginPath(); ctx.arc(x, y, r + 8, 0, Math.PI * 2); ctx.fill();

  // 星球本体
  ctx.fillStyle = p.color;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();

  // 星球纹理
  ctx.fillStyle = p.accent;
  if (planetIdx === 0) {
    // 海洋星：大陆斑块
    ctx.beginPath(); ctx.arc(x - 8, y - 6, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 9, y + 4, 5, 0, Math.PI * 2); ctx.fill();
  } else if (planetIdx === 1) {
    // 荒漠星：沙丘
    ctx.beginPath(); ctx.ellipse(x, y + 8, 20, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x - 4, y + 2, 16, 4, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    // 镜面星：高光
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(x - 8, y - 7, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = p.accent;
    ctx.beginPath(); ctx.arc(x + 5, y + 6, 4, 0, Math.PI * 2); ctx.fill();
  }

  // 标签：无人
  ctx.fillStyle = 'rgba(224,238,255,0.72)';
  ctx.font = '10px "Noto Sans SC", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(p.name + ' · 无人', x, y + r + 16);
}

function drawRings() {
  signalRings = signalRings.filter(function (ring) {
    ring.r += 1.3;
    ring.alpha -= 0.035;
    return ring.alpha > 0;
  });
  signalRings.forEach(function (ring) {
    ctx.strokeStyle = 'rgba(143, 179, 255, ' + ring.alpha + ')';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
    ctx.stroke();
  });
}
