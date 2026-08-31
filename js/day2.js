/* js/day2.js —— 《七日黄粱》第二日·浮金城：追逐路线（横向滚动像素卷轴）
 *
 * 与 game.js 分离，保持与第一日相同的多文件结构。
 * 由 game.js 驱动：
 *   - 进入第二日记忆关：setup(canvas, 障碍数) + reset()
 *   - 每次配对成功：onMatch()  → 消 1 个障碍、人物前进，返回光门是否开启
 *   - 逃亡计时每 200ms：render(escapeTime)  → 相机滚动 + 监管者按时间靠近
 *   - 通关/被抓住：onWin() / onCatch()
 *
 * 障碍数 = 卡牌组数（1 组配对消 1 个）；光门初始在画面外，全消后出现。
 */

let canvas = null;
let ctx = null;

const CELL_W = 60;             // 每格像素宽（画布宽 360，视口 6 格）
const WARDEN_RANGE = 3;        // 满时间时监管者在人物左侧 3 格，时间越少越近，归零才追上
const PPU = 3;                 // 像素块
const SKYLINE = [[0,34,20],[70,52,22],[132,30,16],[178,66,28],[236,42,18],[292,28,14]];
const SKYLINE_W = 360;

let totalCells = 12;           // 路线总格数（人物起点 1 + 障碍 + 光门）
let gateCell = 10;             // 光门所在格（初始在画面外）
let routeObstacles = [];       // 障碍格：2..组数+1
let cleared = new Set();
let personCell = 1;
let personHop = 0;
let wardenCatch = false;
let lastEscape = 100;

/* ================= 精灵 ================= */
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
const PERSON = [
  "................",
  ".......HH.......",
  ".......HH.......",
  "......HHHH......",
  "......HBBH......",
  "......HBBH......",
  "......BBBB......",
  ".....BBBBBB.....",
  "....CCCCCCCC....",
  "....CCCCCCCC....",
  "...CCCCCCCCC....",
  "...CCCCCCCCC....",
  "....CCCCC.......",
  "....CC..CC......",
  "....CC..CC......",
  "................"
];
const PERSON_PAL = { H:'#FDBCB4', B:'#5D4037', C:'#D4A574' };
const WARDEN = [
  "................",
  ".......RR.......",
  ".......RR.......",
  "......RRRR......",
  "......RWWR......",
  "......RWWR......",
  "......RRRR......",
  "......RRRR......",
  ".....RRRRRR.....",
  "....RRRRRRRR....",
  "...RRRRRRRRRR...",
  "...RRRRRRRRRR...",
  "....RR..RR......",
  "....RR..RR......",
  "....RR..RR......",
  "................"
];
const WARDEN_PAL = { R:'#8B0000', W:'#FFFFFF', r:'#5A0000' };
const OBSTACLE = [
  "..GG..",
  ".G..G.",
  "G.BB.G",
  "G.BB.G",
  ".G..G.",
  "..GG..",
  "BBBBBB",
  "OOOOOO",
  "BBBBBB",
  "OOOOOO",
  "BBBBBB",
  "OOOOOO",
  "BBBBBB",
  "OOOOOO",
  "BBBBBB",
  "OOOOOO",
  "BBBBBB",
  "OOOOOO"
];
const OBSTACLE_PAL = { O:'#FF8C00', B:'#101010', G:'#FFD700' };

function cellX(cell) { return cell * CELL_W + CELL_W / 2; }
/* 监管者相对人物的偏移：由逃亡时间决定（满时间 3 格，最后 1/3 贴到身后，归零才追上） */
function wardenOffset(escapeTime) {
  return Math.max(1, Math.round((escapeTime / 100) * WARDEN_RANGE));
}
/* 相机：人物保持在画面约 1/3 处，向右推进时背景随之滚动 */
function getCamX() {
  const W = canvas.width;
  let camX = personCell * CELL_W - W * 0.33;
  return Math.max(0, Math.min(camX, totalCells * CELL_W - W));
}

/* ================= 对外接口 ================= */
/* 设置当前关卡的追逐路线：障碍数 = 卡牌组数 */
export function setup(el, obstacleCount) {
  canvas = el;
  ctx = el.getContext('2d');
  canvas.width = 360;
  canvas.height = 100;
  totalCells = obstacleCount + 3;
  gateCell = obstacleCount + 2;
  routeObstacles = [];
  for (let k = 0; k < obstacleCount; k++) routeObstacles.push(k + 2);
  reset();
  render(100);
}

export function reset() {
  cleared.clear();
  personCell = 1;
  personHop = 0;
  wardenCatch = false;
  lastEscape = 100;
}

/* 配对成功：消 1 个障碍，人物前进；返回光门是否开启 */
export function onMatch() {
  const cell = routeObstacles.find(function (c) { return !cleared.has(c); });
  if (cell === undefined) return { opened: false };
  cleared.add(cell);
  personCell = Math.max(personCell, cell);
  hop();
  render(lastEscape);
  return { opened: cleared.size === routeObstacles.length };
}

/* 通关：人物冲进光门（相机随之滚到光门前） */
export function onWin() {
  personCell = gateCell;
  hop();
  render(100);
}

/* 被抓住：监管者与人物重叠的一帧 */
export function onCatch() {
  wardenCatch = true;
  render(0);
}

function hop() {
  personHop = -8;
  const iv = setInterval(function () {
    personHop += 2;
    render(lastEscape);
    if (personHop >= 0) { personHop = 0; clearInterval(iv); render(lastEscape); }
  }, 30);
}

/* ================= 绘制 ================= */
function drawExit(px, H, camX) {
  const W = canvas.width;
  const x = cellX(gateCell) - camX, gY = H - 22;
  if (x < -60 || x > W + 60) return; // 光门在画面外时先不画
  const open = cleared.size === routeObstacles.length;
  if (!open) {
    // 封死的暗门（带锁）：障碍清完前，右侧不会出现光门
    px.fillStyle = 'rgba(0,0,0,0.45)';
    px.fillRect(x - 18, gY - 54, 36, 54);
    px.fillStyle = '#2A2F38';
    px.fillRect(x - 14, gY - 48, 28, 48);
    px.fillStyle = '#1A1E26';
    px.fillRect(x - 17, gY - 52, 34, 5);
    px.fillStyle = '#8899AA';
    px.fillRect(x - 4, gY - 22, 8, 8);
    px.fillStyle = '#C0CBD6';
    px.fillRect(x - 2, gY - 24, 4, 3);
    return;
  }
  // 金色光门：障碍全消后出现
  px.fillStyle = 'rgba(255,215,0,0.22)';
  px.fillRect(x - 20, gY - 54, 40, 60);
  px.fillStyle = '#6B4226';
  px.fillRect(x - 12, gY - 48, 24, 52);
  px.fillStyle = '#4E2F1B';
  px.fillRect(x - 14, gY - 51, 28, 5);
  px.fillStyle = '#FFD700';
  px.fillRect(x - 4, gY - 42, 8, 46);
}

export function render(escapeTime) {
  lastEscape = escapeTime;
  if (!canvas || !ctx) return;
  const W = canvas.width, H = canvas.height;
  const gY = H - 22;
  const camX = getCamX();
  // 天空
  const sky = ctx.createLinearGradient(0, 0, 0, gY);
  sky.addColorStop(0, '#3a3f4d');
  sky.addColorStop(1, '#262b36');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, gY);
  // 远景天际线（视差 0.5，随相机缓慢移动）
  const par = (camX * 0.5) % SKYLINE_W;
  ctx.fillStyle = '#000';
  SKYLINE.forEach(function (b) {
    ctx.fillRect(b[0] - par, gY - b[1], b[2], b[1]);
    ctx.fillRect(b[0] - par + SKYLINE_W, gY - b[1], b[2], b[1]);
  });
  // 格子分隔淡线（随相机）
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  for (let i = Math.floor(camX / CELL_W); i <= Math.ceil((camX + W) / CELL_W); i++) {
    ctx.beginPath(); ctx.moveTo(i * CELL_W - camX, gY - 48); ctx.lineTo(i * CELL_W - camX, H); ctx.stroke();
  }
  // 地面棋盘格（视差 1）
  const cw = 11, chh = 11;
  const c0 = Math.floor(camX / cw) - 1, c1 = Math.floor((camX + W) / cw) + 1;
  for (let r = 0; r < 2; r++) {
    for (let c = c0; c <= c1; c++) {
      ctx.fillStyle = ((c + r) % 2 === 0) ? '#4A4A4A' : '#3A3A3A';
      ctx.fillRect(c * cw - camX, gY + r * chh, cw, chh);
    }
  }
  // 出口：在画面外则不画；障碍全消后金色光门
  drawExit(ctx, H, camX);
  // 障碍（未清除的，细高塔；只画视口内的）
  routeObstacles.forEach(function (cell) {
    if (cleared.has(cell)) return;
    const x = cellX(cell) - camX;
    if (x < -30 || x > W + 30) return;
    drawSprite(ctx, OBSTACLE, OBSTACLE_PAL, x - 9, gY - 54, PPU);
  });
  // 监管者：位置由逃亡时间决定（时间越少越近，带拖尾残影）
  const wCell = wardenCatch ? personCell : personCell - wardenOffset(escapeTime);
  if (wCell >= 0) {
    const wx = cellX(wCell) - camX;
    ctx.fillStyle = 'rgba(139,0,0,0.35)';
    for (let t = 1; t <= 3; t++) {
      const tx = wx - t * (PPU * 2);
      if (tx < -24) break;
      ctx.fillRect(tx - 24, gY - 48 + t * 3, 48, 48);
    }
    drawSprite(ctx, WARDEN, WARDEN_PAL, wx - 24, gY - 48, PPU);
  }
  // 披风人
  drawSprite(ctx, PERSON, PERSON_PAL, cellX(personCell) - camX - 24, gY - 48 + personHop, PPU);
}
