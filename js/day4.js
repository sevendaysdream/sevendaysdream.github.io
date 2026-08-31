/* js/day4.js —— 《七日黄粱》第四日·永夜都：颂歌→血书（牌阵正上方的诗册画布）
 *
 * 与 game.js 分离，保持与前几日相同的多文件结构。
 * 由 game.js 驱动：
 *   - 进入第四日记忆关：setup(canvas, 总组数) + reset()
 *   - 每次配对成功：onMatch(matchedCount) → 本关的这一句逐渐"融化"变血红
 *     （配对越多、真相浮现越多；配对满时整句化为血书；通关时 onWin 显示"光说不够。要走。"）
 *   - 每次配对失败：onMismatch(mistakes) → 裂纹(1) / 金饰剥落(3)
 *   - 失败：onLose() → 诗册被烧毁、全屏暗红
 *   - 通关：onWin() → 全部诗行变血红 + 中央浮现"光说不够。要走。" + 金框剥落
 *   - stop()：离开关卡时停止动画
 */

let canvas = null;
let ctx = null;

const W = 360;
const H = 170;

const GOLD = '#FFD700';
const GOLD_DARK = '#B8860B';
const BLOOD = '#C11B2A';
const CURTAIN = '#430C0C';
const CURTAIN_DARK = '#1E0404';

const LINE_FONT = '22px "Songti SC","Noto Serif SC","STSong",serif';
const LINE_W = 268;
const LINE_H = 44;
const LINE_X = 46;                 // 单句文字区左上角
const LINE_Y = 74;
const LINE_CX = 180;               // 单句文字水平居中（书册中央）

/* 八行金色颂歌 & 前三行的"真相"（融化后替换） */
const HYMNS = [
  '这座城市永远光明',
  '人人都是诗人',
  '我们歌颂自由',
  '每一句诗都是金子',
  '理想照亮前路',
  '华丽的袍子下是高贵的心',
  '我们爱这座城市',
  '永夜都永无黑夜'
];
const REVEALS = [
  '光明照不到地下室',
  '诗是最便宜的奢侈品',
  '自由的价格是一辈子的债务',
  '金子是借来的',
  '理想是墙上的灯',
  '袍子底下是补丁',
  '我们只是不敢说恨',
  '黑夜在地下等着'
];

/* 每句诗：{ text, reveal }（本关只展示一句，随配对进度逐渐化成血书） */
let rows = [];
let lineBox = [];   // 单句 { x, y, w, h, cx }
let levelLine = 0;  // 本关展示的诗句（第几关 → 第几句）
let totalPairs = 8;let matchedCount = 0;
let progress = 0;   // 配对进度 0..1：驱动"逐渐变成真实的样子"
let shiver = 0;     // 每次配对触发的抖动（真相浮现的瞬间）
let win = false;
let lost = false;
let burn = 0;        // 烧毁进度 0..1
let burnActive = false;
let peel = 0;        // 金框剥落程度 0..1
let peelActive = false;
let mistakes = 0;
let cracks = [];
let flakes = [];
let flames = [];
let truthTime = -1;
let time = 0;
let displayIndex = 0;   // 当前显示的句子（本关固定一句）
let rafId = null;

function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function rnd(a, b) { return a + Math.random() * (b - a); }
function hash2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

/* ================= 布局 ================= */
function buildLayout() {
  lineBox = [{
    x: LINE_X,
    y: LINE_Y,
    w: LINE_W,
    h: LINE_H,
    cx: LINE_CX
  }];
}

/* 把一行文字渲染成 ImageData（供融化逐像素处理） */
function makeTextData(text, color) {
  const c = document.createElement('canvas');
  c.width = LINE_W;
  c.height = LINE_H;
  const g = c.getContext('2d');
  g.font = LINE_FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(text, LINE_W / 2, LINE_H / 2);
  return g.getImageData(0, 0, LINE_W, LINE_H);
}

/* ================= 对外接口 ================= */
export function setup(el, pairs, lineIndex) {
  canvas = el;
  ctx = el.getContext('2d');
  canvas.width = W;
  canvas.height = H;
  stop();
  levelLine = (lineIndex || 0) % HYMNS.length; // 本关展示的诗句（第几关 → 第几句）
  totalPairs = pairs || 8;
  reset();
  loop();
}

export function reset() {
  rows = HYMNS.map(function (text, i) {
    return { text: text, reveal: REVEALS[i] || null };
  });
  matchedCount = 0;
  progress = 0;
  shiver = 0;
  win = false;
  lost = false;
  burn = 0;
  burnActive = false;
  peel = 0;
  peelActive = false;
  mistakes = 0;
  cracks = [];
  flakes = [];
  flames = [];
  truthTime = -1;
  displayIndex = levelLine; // 本关就展示这一句
  buildLayout();
}

/* 配对成功：本关的这一句逐渐"融化"变血红（真相随之浮现）——
 * 配对越多，金色颂歌溶解越多、血红真相显现越多。
 * 返回是否触发了变化（供播放玻璃破碎音） */
export function onMatch(count) {
  matchedCount = count;
  progress = totalPairs > 0 ? Math.min(1, count / totalPairs) : 1;
  shiver = 1; // 每次配对：真相浮现的瞬间抖动
  return { melted: true };
}

/* 配对失败：裂纹 / 金饰剥落 */
export function onMismatch(m) {
  mistakes = m;
  if (m === 1) addCrack();
  if (m === 3) {
    peelActive = true;
    spawnFlakes(8);
  }
}

/* 通关：剩余诗行全部融化变血红 + 中央浮现"光说不够。要走。" + 金框剥落 */
export function onWin() {
  win = true;
  peelActive = true;
  truthTime = time;
  progress = 1; // 整句已彻底化作血书
}

/* 失败：诗册被烧毁，全屏暗红 */
export function onLose() {
  lost = true;
  burnActive = true;
}

export function stop() {
  if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
}

/* ================= 动画循环 ================= */
function loop() {
  time++;
  if (shiver > 0) shiver = Math.max(0, shiver - 0.02); // 抖动衰减
  render();
  rafId = requestAnimationFrame(loop);
}

function render() {
  if (!canvas || !ctx) return;
  ctx.clearRect(0, 0, W, H);
  drawCurtain();
  drawFrame();
  drawBook();
  drawLine(displayIndex);
  if (win && truthTime >= 0) drawTruth();
  drawCracks();
  drawCandles();
  updatePeel();
  updateFlakes();
  updateFlames();
  if (lost) drawBurn();
}

/* ================= 背景：深红丝绒幕布 ================= */
function drawCurtain() {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#310B0B');
  bg.addColorStop(1, '#160303');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // 左右幕布
  drawPanel(0, 30);
  drawPanel(W - 30, W);

  // 顶部金杆
  ctx.fillStyle = '#8B6914';
  ctx.fillRect(0, 0, W, 4);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 1, W, 2);
}

function drawPanel(x0, x1) {
  const grad = ctx.createLinearGradient(x0, 0, x1, 0);
  grad.addColorStop(0, CURTAIN_DARK);
  grad.addColorStop(0.4, CURTAIN);
  grad.addColorStop(0.6, '#5A1111');
  grad.addColorStop(1, CURTAIN_DARK);
  ctx.fillStyle = grad;
  ctx.fillRect(x0, 4, x1 - x0, H - 4);

  // 纵向褶皱
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i < 5; i++) {
    const x = x0 + (x1 - x0) * i / 5;
    ctx.beginPath();
    ctx.moveTo(x, 6);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  // 内缘高光
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.moveTo(x1, 6);
  ctx.lineTo(x1, H);
  ctx.stroke();
}

/* ================= 华丽镀金边框 ================= */
function drawFrame() {
  const dimmed = win; // 通关后金框剥落变暗
  ctx.strokeStyle = dimmed ? '#4A3820' : '#8B6914';
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 6, W - 32, H - 12);
  ctx.strokeStyle = dimmed ? '#6A5A2A' : GOLD;
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 10, W - 40, H - 20);
  ctx.strokeStyle = dimmed ? 'rgba(120,100,50,0.5)' : 'rgba(255,215,0,0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(24, 14, W - 48, H - 28);

  if (!win) {
    // 边框上的金色装饰点（随剥落程度渐隐）
    ctx.globalAlpha = Math.max(0, 1 - peel * 0.9);
    ctx.fillStyle = GOLD;
    [60, 120, 180, 240, 300].forEach(function (x) {
      ctx.beginPath(); ctx.arc(x, 10, 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x, H - 10, 1.6, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
    drawCornerOrnaments();
  }
}

function drawCornerOrnaments() {
  const pts = [[16, 6], [W - 16, 6], [16, H - 6], [W - 16, H - 6]];
  ctx.strokeStyle = GOLD_DARK;
  ctx.lineWidth = 1.6;
  pts.forEach(function (p) {
    ctx.beginPath();
    ctx.arc(p[0], p[1], 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(p[0], p[1], 2.4, 0, Math.PI * 2);
    ctx.fill();
  });
}

/* ================= 摊开的巨大诗册 ================= */
function drawBook() {
  drawPage(46, 50, 132, 92);
  drawPage(182, 50, 132, 92);
  // 书脊
  ctx.fillStyle = '#7A5A20';
  ctx.fillRect(174, 46, 12, 100);
  ctx.fillStyle = '#5A3E14';
  ctx.fillRect(177, 46, 2, 100);
  ctx.fillStyle = GOLD;
  ctx.fillRect(179, 52, 1.5, 88);
  // 书页外沿金边
  ctx.fillStyle = GOLD_DARK;
  ctx.fillRect(46, 46, 132, 3);
  ctx.fillRect(182, 46, 132, 3);
  ctx.fillRect(46, 142, 132, 3);
  ctx.fillRect(182, 142, 132, 3);
  ctx.fillRect(46, 46, 3, 96);
  ctx.fillRect(178, 46, 3, 96);
  ctx.fillRect(182, 46, 3, 96);
  ctx.fillRect(314, 46, 3, 96);
}

function drawPage(x, y, w, h) {
  const burnt = lost && burn > 0.2;
  const pg = ctx.createLinearGradient(x, y, x, y + h);
  if (burnt) {
    pg.addColorStop(0, '#3A1A12');
    pg.addColorStop(1, '#241009');
  } else {
    pg.addColorStop(0, '#F7ECD2');
    pg.addColorStop(1, '#E0CCA6');
  }
  ctx.fillStyle = pg;
  ctx.fillRect(x, y, w, h);
  // 内阴影（书脊侧略深）
  const sh = ctx.createLinearGradient(x, 0, x + w, 0);
  sh.addColorStop(0, 'rgba(0,0,0,0.06)');
  sh.addColorStop(0.12, 'rgba(0,0,0,0)');
  sh.addColorStop(0.88, 'rgba(0,0,0,0)');
  sh.addColorStop(1, 'rgba(0,0,0,0.06)');
  ctx.fillStyle = sh;
  ctx.fillRect(x, y, w, h);
  // 诗册淡网格线
  ctx.strokeStyle = 'rgba(90,62,20,0.08)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    const ly = y + (h / 5) * i;
    ctx.beginPath(); ctx.moveTo(x + 6, ly); ctx.lineTo(x + w - 6, ly); ctx.stroke();
  }
}

/* ================= 颂歌（本关一句，逐渐化成血书） ================= */
function drawLine(i) {
  if (i !== displayIndex) return;
  const r = rows[displayIndex];
  const box = lineBox[0];
  if (progress <= 0.001) {
    drawText(box.cx, box.y + LINE_H / 2, r.text, GOLD, LINE_FONT);
  } else if (progress >= 0.999) {
    drawText(box.cx, box.y + LINE_H / 2, r.reveal || r.text, BLOOD, LINE_FONT);
  } else {
    drawBlend(r, box);
  }
}

/* 渐变成真实：金色颂歌随配对进度溶解，血红真相随之浮现 */
function drawBlend(r, box) {
  const w = LINE_W, h = LINE_H;
  const dg = clamp(progress * 1.15, 0, 1); // 金色溶解程度
  const ar = clamp(progress * 1.15, 0, 1); // 血红真相浮现程度
  const jitter = Math.round(shiver * 3);   // 配对瞬间的扭曲抖动
  const gd = makeTextData(r.text, GOLD).data;
  const rd = makeTextData(r.reveal || r.text, BLOOD).data;
  const sc = document.createElement('canvas');
  sc.width = w;
  sc.height = h;
  const sg = sc.getContext('2d');
  const out = sg.createImageData(w, h);
  const od = out.data;
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const i4 = (py * w + px) * 4;
      const ga = gd[i4 + 3];
      const ra = rd[i4 + 3];
      if (ga <= 0 && ra <= 0) continue;
      const hsh = hash2(px, py);
      // 从边缘开始溶解
      const edge = Math.min(
        Math.min(px, w - 1 - px) / (w / 2),
        Math.min(py, h - 1 - py) / (h / 2)
      );
      const goldOn = ga > 0 && (hsh + edge * 0.8) / 1.8 > dg;
      const redOn = ra > 0 && hsh < ar;
      if (redOn) {
        const ox = jitter > 0 ? Math.round((hsh - 0.5) * jitter * 2) : 0;
        const ti = (py * w + clamp(px + ox, 0, w - 1)) * 4;
        od[ti] = rd[i4]; od[ti + 1] = rd[i4 + 1]; od[ti + 2] = rd[i4 + 2]; od[ti + 3] = 255;
      } else if (goldOn) {
        od[i4] = gd[i4]; od[i4 + 1] = gd[i4 + 1]; od[i4 + 2] = gd[i4 + 2]; od[i4 + 3] = 255;
      }
    }
  }
  sg.putImageData(out, 0, 0);
  ctx.drawImage(sc, box.x, box.y);
}

function drawText(cx, cy, text, color, font) {
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // 深色描边：金色文字叠在浅色书页上也能看清
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(40,20,5,0.9)';
  ctx.strokeText(text, cx, cy);
  ctx.fillStyle = color;
  ctx.shadowColor = color === GOLD ? 'rgba(255,215,0,0.55)' : 'rgba(160,20,30,0.5)';
  ctx.shadowBlur = 4;
  ctx.fillText(text, cx, cy);
  ctx.shadowBlur = 0;
}



/* ================= 通关：中央浮现"光说不够。要走。" ================= */
function drawTruth() {
  const p = clamp((time - truthTime) / 60, 0, 1);
  ctx.globalAlpha = p;
  ctx.font = 'bold 26px "Songti SC","Noto Serif SC",serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(180,20,30,0.9)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = BLOOD;
  ctx.fillText('光说不够。要走。', LINE_CX, 96);
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  // 血红的横线（像刀刻）
  ctx.strokeStyle = 'rgba(150,20,30,' + (0.6 * p) + ')';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(LINE_CX - 50, 110);
  ctx.lineTo(LINE_CX + 50, 110);
  ctx.stroke();
}

/* ================= 裂纹（配对失败） ================= */
function addCrack() {
  const cx = rnd(70, 290);
  const cy = rnd(52, 140);
  const pts = [{ x: cx, y: cy }];
  let px = cx, py = cy;
  let ang = rnd(0, Math.PI * 2);
  const segs = 6 + Math.floor(rnd(0, 6));
  for (let i = 0; i < segs; i++) {
    ang += rnd(-0.7, 0.7);
    const len = rnd(5, 13);
    px += Math.cos(ang) * len;
    py += Math.sin(ang) * len;
    if (px < 30 || px > W - 30 || py < 20 || py > H - 16) break;
    pts.push({ x: px, y: py });
  }
  cracks.push(pts);
}

function drawCracks() {
  cracks.forEach(function (pts) {
    ctx.strokeStyle = 'rgba(25,4,4,0.65)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
  });
}

/* ================= 金色烛台 ================= */
function drawCandles() {
  drawCandle(42, 40);
  drawCandle(W - 42, 40);
}

function drawCandle(cx, baseY) {
  // 烛台底座
  ctx.fillStyle = GOLD_DARK;
  ctx.beginPath(); ctx.ellipse(cx, baseY + 2, 9, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#C9A227';
  ctx.beginPath(); ctx.ellipse(cx, baseY, 8, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  // 烛身
  const h = 14;
  ctx.fillStyle = '#F5E6C8';
  ctx.fillRect(cx - 3, baseY - h, 6, h);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(cx - 3, baseY - h, 2, h);
  // 火苗（闪烁；烧毁后熄灭）
  if (lost) return;
  const fl = 1 + Math.sin(time * 0.25 + cx) * 0.15;
  const fy = baseY - h - 2;
  const fh = 8 * fl, fw = 4.5 * fl;
  const grad = ctx.createRadialGradient(cx, fy, 0, cx, fy, fh);
  grad.addColorStop(0, '#FFF6D8');
  grad.addColorStop(0.4, '#FFD24A');
  grad.addColorStop(1, 'rgba(255,140,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(cx, fy, fw, fh, 0, 0, Math.PI * 2);
  ctx.fill();
  // 光晕
  ctx.fillStyle = 'rgba(255,210,90,0.10)';
  ctx.beginPath();
  ctx.arc(cx, fy, 18 + fl * 4, 0, Math.PI * 2);
  ctx.fill();
}

/* ================= 金饰剥落（金屑粒子） ================= */
function spawnFlakes(n) {
  for (let i = 0; i < n; i++) {
    flakes.push({
      x: rnd(20, W - 20),
      y: rnd(8, 60),
      vx: rnd(-0.5, 0.5),
      vy: rnd(0.3, 1.2),
      rot: rnd(0, Math.PI * 2),
      vr: rnd(-0.08, 0.08),
      size: rnd(2, 5),
      life: 0
    });
  }
}

function updateFlakes() {
  flakes = flakes.filter(function (f) {
    f.x += f.vx;
    f.y += f.vy;
    f.rot += f.vr;
    f.life++;
    if (f.y > H || f.life > 200) return false;
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.rot);
    ctx.fillStyle = win ? 'rgba(255,215,0,0.9)' : 'rgba(255,215,0,0.6)';
    ctx.fillRect(-f.size / 2, -f.size / 2, f.size, f.size * 0.7);
    ctx.restore();
    return true;
  });
}

function updatePeel() {
  if (!peelActive) return;
  peel = Math.min(1, peel + 0.004);
  if (time % 5 === 0) spawnFlakes(win ? 3 : 1);
}

/* ================= 烧毁（失败）：火焰 + 全屏暗红 ================= */
function spawnFlame() {
  flames.push({
    x: rnd(60, W - 60),
    y: rnd(60, 112),
    vx: rnd(-0.4, 0.4),
    vy: rnd(-1.4, -0.6),
    life: 0,
    max: rnd(28, 58),
    size: rnd(2, 5),
    warm: Math.random() < 0.3
  });
}

function updateFlames() {
  if (burnActive && time % 2 === 0) spawnFlame();
  flames = flames.filter(function (f) {
    f.x += f.vx;
    f.y += f.vy;
    f.life++;
    const a = 1 - f.life / f.max;
    if (a <= 0) return false;
    ctx.fillStyle = f.warm ? 'rgba(255,150,30,' + (a * 0.8) + ')' : 'rgba(255,60,30,' + (a * 0.8) + ')';
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.size * (0.5 + a * 0.5), 0, Math.PI * 2);
    ctx.fill();
    return true;
  });
}

function drawBurn() {
  burn = Math.min(1, burn + 0.008);
  // 全屏暗红覆盖
  ctx.fillStyle = 'rgba(60, 4, 8, ' + (0.35 + burn * 0.5) + ')';
  ctx.fillRect(0, 0, W, H);
  // 边缘渐暗
  const g = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, 200);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(30,0,2,' + (0.5 * burn) + ')');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}
