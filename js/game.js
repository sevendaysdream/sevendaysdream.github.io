/* js/game.js —— 《七日黄粱》主游戏逻辑：记忆配对 + 第一日选关 / 推进 */
import { AudioEngine } from './audio.js';
import { TOTAL_LEVELS, LEVELS_PER_CHAPTER, CHAPTERS, LEVELS } from './levels.js';
import * as day2 from './day2.js'; // 第二日：追逐路线（横向滚动像素卷轴）
import * as day3 from './day3.js'; // 第三日：舷窗星海 + 莫斯密码发信
import * as day4 from './day4.js'; // 第四日：永夜都诗册（颂歌→血书）
import * as day5 from './day5.js'; // 第五日：灵台古镜（拭雾见己）
import * as day6 from './day6.js'; // 第六日：窗外桑葚树（女孩）

const audio = new AudioEngine();

/* ================= DOM ================= */
const $ = (id) => document.getElementById(id);
const grid = $('grid');
const silkWrap = $('silkWrap');
const silkFill = $('silkFill');
const escapeWrap = $('escapeWrap');
const escapeFill = $('escapeFill');
const pairCountEl = $('pairCount');
const yarnCountEl = $('yarnCount');
const timerEl = $('timerEl');
const topTitle = $('topTitle');
const speechBubble = $('speechBubble');
const speechText = $('speechText');
const restartBtn = $('restartBtn');
const homeBtn = $('homeBtn');
const muteBtn = $('muteBtn');
const settingsBtn = $('settingsBtn');
const settingsModal = $('settingsModal');
const crackBtn = $('crackBtn');
const crackNote = $('crackNote');
const settingsCloseBtn = $('settingsCloseBtn');
const winModal = $('winModal');
const loseModal = $('loseModal');
const loseTitleEl = $('loseTitle');
const loseStoryEl = $('loseStory');
const loseNoteEl = $('loseNote');
const nextBtn = $('nextBtn');
const winRestartBtn = $('winRestartBtn');
const winHomeBtn = $('winHomeBtn');
const loseRetryBtn = $('loseRetryBtn');
const loseHomeBtn = $('loseHomeBtn');
const selectScreen = $('selectScreen');
const gameScreen = $('gameScreen');
const routeArea = $('routeArea');
const routeCanvas = $('routeCanvas');
const signalArea = $('signalArea');
const signalCanvas = $('signalCanvas');
const morseCodeEl = $('morseCode');
const morseLabelEl = $('morseLabel');
const morseProgressEl = $('morseProgress');
const hymnArea = $('hymnArea');
const hymnCanvas = $('hymnCanvas');
const mirrorArea = $('mirrorArea');
const mirrorCanvas = $('mirrorCanvas');
const windowArea = $('windowArea');
const windowCanvas = $('windowCanvas');
const chapterBlocks = $('chapterBlocks');
const winTitle = $('winTitle');
const winStory = $('winStory');
const toast = $('toast');
const grandmaImg = $('grandmaImg');
const grandmaEl = $('grandma');
const jigsawScreen = $('jigsawScreen');
const jigsawBoard = $('jigsawBoard');
const jigsawTray = $('jigsawTray');
const winPieceNote = $('winPieceNote');
const winPiece = $('winPiece');
const winFootNote = $('winFootNote');
const jigsawDoneModal = $('jigsawDoneModal');
const jigsawDoneImg = $('jigsawDoneImg');
const jigsawDoneBtn = $('jigsawDoneBtn');
const jigsawViewModal = $('jigsawViewModal');
const jigsawViewImg = $('jigsawViewImg');
const jigsawViewClose = $('jigsawViewClose');
const stageEl = $('stage');
let grandmaGifTimer = null;

/* ================= 舞台自适应（整体随窗口缩放，保证不滚动） ================= */
function fitStage() {
  if (!stageEl) return;
  stageEl.style.transform = 'none'; // 先还原，量取自然尺寸
  const w = stageEl.offsetWidth;
  const h = stageEl.offsetHeight;
  if (!w || !h) return;
  let s;
  if (selectScreen && !selectScreen.hidden) {
    // 选关页：只按宽度适配，内容高时可向下滚动（不压缩）
    s = Math.min(window.innerWidth / w, 1);
  } else {
    // 游戏 / 拼图界面：整体缩放铺满一屏（不滚动）
    s = Math.min(window.innerWidth / w, window.innerHeight / h, 1);
  }
  stageEl.style.transform = 'scale(' + s + ')';
}
window.addEventListener('resize', fitStage);

/* ================= 进度（localStorage，按日分章存档） ================= */
const PROGRESS_KEY = 'qihuang_progress_50';
const CRACKED_KEY = 'qihuang_cracked';
function blankChapter() {
  return { unlocked: 1, completed: [], pieces: [] };
}
function migrateRaw(raw) {
  const chapters = CHAPTERS.map(function () { return blankChapter(); });
  if (raw && Array.isArray(raw.chapters)) {
    // 兼容：已有存档天数 < 当前天数（如新增第三日后）→ 缺失的章用空白章补齐，保留已有关卡进度
    return CHAPTERS.map(function (_, i) {
      const c = raw.chapters[i];
      if (!c) return blankChapter();
      return {
        unlocked: Math.min(Math.max(1, c.unlocked || 1), LEVELS_PER_CHAPTER),
        completed: Array.isArray(c.completed) ? c.completed : [],
        pieces: Array.isArray(c.pieces) ? c.pieces : []
      };
    });
  }
  // 旧版全局存档（仅第一日）→ 迁移到各章
  const oldCompleted = Array.isArray(raw && raw.completed) ? raw.completed : [];
  const oldPieces = Array.isArray(raw && raw.pieces) ? raw.pieces : [];
  oldCompleted.forEach(function (g) {
    const ci = Math.floor((g - 1) / LEVELS_PER_CHAPTER);
    const idx = ((g - 1) % LEVELS_PER_CHAPTER) + 1;
    if (ci < chapters.length && !chapters[ci].completed.includes(idx)) chapters[ci].completed.push(idx);
  });
  chapters.forEach(function (c, ci) {
    let u = 1;
    c.completed.forEach(function (idx) { if (idx < LEVELS_PER_CHAPTER) u = Math.max(u, idx + 1); });
    if (ci === 0 && raw && raw.unlocked) u = Math.min(Math.max(u, raw.unlocked), LEVELS_PER_CHAPTER);
    c.unlocked = u;
  });
  oldPieces.forEach(function (p) {
    if (p >= 1 && p <= 8 && !chapters[0].pieces.includes(p)) chapters[0].pieces.push(p);
  });
  return chapters;
}
function loadProgress() {
  try {
    const raw = JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}');
    return { chapters: migrateRaw(raw) };
  } catch (e) {
    return { chapters: CHAPTERS.map(function () { return blankChapter(); }) };
  }
}
let progress = loadProgress();
function saveProgress() {
  try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress)); } catch (e) { /* 忽略 */ }
}

/* 破解版：把所有章节标记为全部通关（解锁 + 完成 + 全部拼图碎片） */
function applyCrackedProgress() {
  progress.chapters.forEach(function (ch) {
    ch.unlocked = LEVELS_PER_CHAPTER;
    for (let i = 1; i <= LEVELS_PER_CHAPTER; i++) {
      if (!ch.completed.includes(i)) ch.completed.push(i);
    }
    for (let i = 1; i <= JIGSAW_PIECES; i++) {
      if (!ch.pieces.includes(i)) ch.pieces.push(i);
    }
  });
  saveProgress();
}

/* ================= 关卡内状态 ================= */
let currentLevel = 1;
let level = null;
let flippedCards = [];
let matchedCount = 0;
let wave = 0;          // 第二日：当前波（0 起）
let waveMatched = 0;   // 第二日：当前波已配对数
let mistakes = 0;
let isProcessing = false;
let bubbleTimer = null;
let toastTimer = null;
let tutorialFirstFlip = false; // 第一关"玩中教"：是否已提示记住位置
let tutorialMismatch = false;  // 第一关"玩中教"：是否已提示配错
let levelTimeLimit = 0; // 记忆关限时（秒）
let levelTimeLeft = 0;
let timerInterval = null;
// 第二日：逃亡时间
let escapeTime = 100;
let escapeDrain = 0;       // 每 0.2s 流失量
let escapeInterval = null;
let escapeWarned = false;  // 是否已提示监管者逼近
let gameWon = false;       // 逃亡中通关后停止倒计时

/* ================= 拼图关状态（第 9 关） ================= */
const JIGSAW_PIECES = 8; // 4 列 × 2 行（第 1~8 关记忆关各得一块）
const placedPieces = new Set();
let selectedPiece = null;
let placedCount = 0;
let jigsawImgSrc = 'assets/images/first_jigsaw.png';

/* ================= 工具 ================= */
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildDeck(lv) {
  // 从该章素材池随机取 pairs 个，再两两成对并打乱
  const chosen = shuffle(lv.emojis.slice()).slice(0, lv.pairs);
  return shuffle(chosen.concat(chosen));
}

/* ================= 渲染牌面 ================= */
function renderGrid(deck) {
  grid.innerHTML = '';
  grid.style.gridTemplateColumns = 'repeat(' + level.cols + ', 1fr)';
  deck.forEach(function (emoji) {
    const card = document.createElement('div');
    card.className = 'card';
    card.dataset.emoji = emoji;
    card.innerHTML =
      '<div class="card-inner">' +
        '<div class="card-face card-back"></div>' +
        '<div class="card-face card-front"><span>' + emoji + '</span></div>' +
      '</div>';

    card.addEventListener('pointerdown', function () { card.classList.add('pressing'); });
    card.addEventListener('pointerup', function () { card.classList.remove('pressing'); });
    card.addEventListener('pointerleave', function () { card.classList.remove('pressing'); });
    card.addEventListener('click', function () { onCardClick(card); });

    grid.appendChild(card);
  });
}

/* ================= 点击与配对判定 ================= */
function onCardClick(card) {
  if (isProcessing) return;
  if (card.classList.contains('flipped') || card.classList.contains('matched')) return;

  card.classList.add('flipped');
  flippedCards.push(card);
  if (level.chapterIndex === 1) audio.playDay2Flip();
  else if (level.chapterIndex === 2) audio.playDay3Flip();
  else if (level.chapterIndex === 3) audio.playDay4Flip();
  else if (level.chapterIndex !== 4) audio.playFlip(); // 灵台：翻牌也保持寂静

  // 第一关"玩中教"：翻开第一张时提醒记住位置
  if (level.n === 1 && flippedCards.length === 1 && !tutorialFirstFlip) {
    tutorialFirstFlip = true;
    showBubble('记住这张牌的位置，再点开另一张看看');
  }

  if (flippedCards.length === 2) {
    isProcessing = true;
    const a = flippedCards[0];
    const b = flippedCards[1];
    if (a.dataset.emoji === b.dataset.emoji) {
      handleMatch(a, b);
    } else {
      handleMismatch(a, b);
    }
  }
}

function handleMatch(a, b) {
  matchedCount++;
  waveMatched++;
  if (level.chapterIndex === 1) audio.playDay2Match();
  else if (level.chapterIndex === 2) audio.playDay3Match();
  else if (level.chapterIndex === 3) audio.playDay4Match();
  else if (level.chapterIndex !== 4) audio.playMatch(); // 灵台：无音效
  if (level.chapterIndex !== 4) playGrandmaGif(); // 灵台：没有 NPC

  // 第二日：配对成功 → 消 1 个障碍、人物前进；机器人说话；障碍全消后光门出现
  if (level.chapterIndex === 1) {
    const r = day2.onMatch();
    if (r.opened) showBubble('光门出现了！快走！');
    else showDay2MatchLine();
  }

  // 第三日：配对成功 → 向宇宙发送一个莫斯字符；整关拼成一句话
  if (level.chapterIndex === 2) {
    const r = day3.onMatch();
    appendMorseChar(r);
    if (r.done) {
      day3.onWin(); // 信号化作层层光环发向宇宙
      if (morseLabelEl) { morseLabelEl.textContent = '✅ 信号已发送'; morseLabelEl.classList.add('sent'); }
      showBubble('信号已发向宇宙……', 4200);
    } else {
      showDay3MatchLine();
    }
  }

  // 第四日：配对成功 → 诗行"融化"变血红；触发玻璃破碎音 + 诗人台词
  if (level.chapterIndex === 3) {
    const r = day4.onMatch(matchedCount);
    if (r.melted) audio.playDay4Crack(); // 玻璃破碎
    showDay4MatchLine();
  }

  // 第五日：配对成功 → 古镜雾气消散、天空转晴
  if (level.chapterIndex === 4) {
    day5.onMatch(matchedCount);
  }

  // 第六日：配对成功 → 窗外桑葚树熟一分、天气转晴；女孩偶尔说话
  if (level.chapterIndex === 5) {
    day6.onMatch(matchedCount);
    showDay6MatchLine();
  }

  // 第二日：配对成功 → 监管者后退，逃亡时间加长
  if (level.timerMode === 'escape') {
    escapeTime = Math.min(100, escapeTime + 12);
    updateEscape();
    escapeWrap.classList.add('gain');
    setTimeout(function () { escapeWrap.classList.remove('gain'); }, 650);
  }

  // 第一关（第一日）"玩中教"：第一次配对成功时鼓励
  if (level.n === 1 && matchedCount === 1) {
    showBubble('配对成功！还剩最后一对，加油！');
  }

  a.classList.add('glow');
  b.classList.add('glow');

  setTimeout(function () {
    a.classList.remove('glow');
    b.classList.remove('glow');
    a.classList.add('matched');
    b.classList.add('matched');
    flippedCards = [];
    isProcessing = false;
    updateUI();
    checkGrandma();

    // 本波全部配对 → 进入下一波或通关
    if (waveMatched === level.pairs) {
      if (wave < level.waves - 1) {
        setTimeout(advanceWave, 600);
      } else {
        if (level.chapterIndex === 4) day5.onWin(); // 灵台：先看雾散泪落、彩虹与"我在这里。"
        if (level.chapterIndex === 5) day6.onWin(); // 女孩：先看满树紫黑桑葚发光
        setTimeout(showWin, (level.chapterIndex === 4 || level.chapterIndex === 5) ? 2500 : 700);
      }
    }
  }, 550);
}

/* 进入下一波（新的 16 张卡片出现；第二日齿轮阵 / 第三日星海新一组卡牌） */
function advanceWave() {
  wave++;
  waveMatched = 0;
  flippedCards = [];
  isProcessing = false;
  renderGrid(buildDeck(level));
  if (level.chapterIndex === 2) {
    showBubble('舷窗外星光一闪……又一组卡牌漂了出来', 3600);
  } else if (level.chapterIndex === 1) {
    showBubble('新的齿轮阵出现了……');
  } else {
    showBubble('新的图案出现了……');
  }
}

function handleMismatch(a, b) {
  mistakes++;
  updateUI();
  if (level.timerMode === 'comfort') flashSilk();
  if (level.chapterIndex === 1) audio.playDay2Fail();
  else if (level.chapterIndex === 2) audio.playDay3Fail();
  else if (level.chapterIndex === 3) audio.playDay4Fail();
  else if (level.chapterIndex !== 4 && level.chapterIndex !== 5) audio.playFail(); // 灵台/女孩：配错无音效
  // 第四日：配对失败 → 诗册出现裂纹 / 金饰剥落
  if (level.chapterIndex === 3) day4.onMismatch(mistakes);

  // 第一关"玩中教"：第一次配错时提示记住位置
  if (level.n === 1 && !tutorialMismatch) {
    tutorialMismatch = true;
    showBubble('不一样，记住它们的位置，再试试');
  }

  a.classList.add('shake');
  b.classList.add('shake');

  setTimeout(function () {
    a.classList.remove('flipped', 'shake');
    b.classList.remove('flipped', 'shake');
    flippedCards = [];
    isProcessing = false;

    if (level.timerMode === 'comfort' && mistakes >= level.maxMistakes) {
      // 第一日次数用尽：奶奶帮翻一组 + 再给机会（不失败）
      grandmaRescue();
    }
    // 第四日（hymn）不因错误次数失败，只以时间（超时）为失败条件
  }, 950);
}

/* ================= UI 更新 ================= */
function updateUI() {
  pairCountEl.textContent = '配对: ' + matchedCount + '/' + (level.totalPairs || level.pairs);
  yarnCountEl.textContent = matchedCount;
  // 第一日：蛛丝容错条；第二日走逃亡时间条（见 updateEscape）
  if (level.timerMode === 'comfort') {
    const silkPercent = Math.max(0, ((level.maxMistakes - mistakes) / level.maxMistakes) * 100);
    silkFill.style.width = silkPercent + '%';
    silkFill.classList.toggle('danger', silkPercent <= 30);
  }
}

function flashSilk() {
  silkWrap.classList.remove('flash', 'shake');
  void silkWrap.offsetWidth; // 强制重排以重放动画
  silkWrap.classList.add('flash');
  silkWrap.classList.add('shake');
  setTimeout(function () {
    silkWrap.classList.remove('flash', 'shake');
  }, 600);
}

/* ================= 关卡计时（记忆关限时） ================= */
function startTimer(limit) {
  clearTimer();
  if (!limit || limit <= 0) return;
  levelTimeLimit = limit;
  levelTimeLeft = limit;
  updateTimer();
  if (timerEl) timerEl.hidden = false;
  timerInterval = setInterval(function () {
    levelTimeLeft--;
    updateTimer();
    if (levelTimeLeft <= 0) {
      clearTimer();
      onLevelTimeout();
    }
  }, 1000);
}

function clearTimer() {
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = null;
  if (timerEl) timerEl.hidden = true;
}

function updateTimer() {
  if (!timerEl) return;
  timerEl.textContent = '⏱ ' + levelTimeLeft + 's';
  timerEl.classList.toggle('low', levelTimeLeft <= 10);
}

/* 超时：第一日奶奶安慰、重新给时间继续玩（不清进度、不算失败）；
 * 第四日时间到即失败（不给额外时间，诗册在黑暗中燃尽）。 */
function onLevelTimeout() {
  if (level && level.timerMode === 'hymn') {
    day4.onLose();          // 诗册被烧毁画面
    audio.setBgmRate(1.0);
    showLose();
    return;
  }
  showBubble('别着急，慢慢来', 5000);
  audio.playClick();
  startTimer(levelTimeLimit);
}

/* ================= 第二日：逃亡时间（归零被监管者抓住） ================= */
function startEscape() {
  clearEscape();
  if (level.timerMode !== 'escape' || level.type === 'jigsaw') return;
  escapeTime = 100;
  escapeWarned = false;
  gameWon = false;
  updateEscape();
  escapeWrap.hidden = false;
  escapeInterval = setInterval(function () {
    if (gameWon) return;
    escapeTime = Math.max(0, escapeTime - escapeDrain);
    updateEscape();
    if (level.chapterIndex === 1) day2.render(escapeTime); // 追逐路线随逃亡时间滚动
    if (escapeTime <= 0) {
      clearEscape();
      onEscapeTimeout();
    }
  }, 200);
}
function clearEscape() {
  if (escapeInterval) clearInterval(escapeInterval);
  escapeInterval = null;
  escapeWrap.hidden = true;
}
function updateEscape() {
  if (!escapeFill) return;
  escapeFill.style.width = escapeTime + '%';
  escapeWrap.classList.toggle('low', escapeTime < 40);
  // 监管者逼近：音乐加速 + 一次性提示
  if (escapeTime < 40 && !escapeWarned) {
    escapeWarned = true;
    showBubble('滴答……滴答……他追上来了！');
    audio.setBgmRate(1.15);
  }
}
function onEscapeTimeout() {
  if (level && level.chapterIndex === 1) day2.onCatch(); // 画出监管者抓住人物的一帧
  audio.setBgmRate(1.0);
  showLose(); // 第二日：被监管者抓住 → 失败
}

/* 帮奶奶找一组可翻开的牌（未匹配、未翻开） */
function findRevealPair() {
  const unmatched = Array.from(document.querySelectorAll('.card'))
    .filter(c => !c.classList.contains('matched') && !c.classList.contains('flipped'));
  const groups = {};
  unmatched.forEach(function (c) {
    (groups[c.dataset.emoji] = groups[c.dataset.emoji] || []).push(c);
  });
  for (const e in groups) {
    if (groups[e].length >= 2) return groups[e].slice(0, 2);
  }
  return null;
}

/* 次数用尽：奶奶帮翻开一组，并再给机会继续玩（不失败） */
function grandmaRescue() {
  const pair = findRevealPair();
  audio.playMatch();
  playGrandmaGif();
  showBubble('别担心，我来帮你', 6000); // 帮翻提示多放一会

  // 再给机会（蛛丝回升）
  mistakes = 0;
  level.maxMistakes += 2;

  if (pair) {
    isProcessing = true;
    const a = pair[0];
    const b = pair[1];
    a.classList.add('flipped', 'glow');
    b.classList.add('flipped', 'glow');
    setTimeout(function () {
      a.classList.remove('glow');
      b.classList.remove('glow');
      a.classList.add('matched');
      b.classList.add('matched');
      matchedCount++;
      isProcessing = false;
      updateUI();
      // 不在此触发 checkGrandma，避免剧情气泡立刻覆盖“别担心，我来帮你”
      if (matchedCount === level.pairs) {
        setTimeout(showWin, 700);
      }
    }, 750);
  } else {
    updateUI();
  }
}

/* ================= 奶奶对话 ================= */
function showBubble(text, ms) {
  ms = ms || 4200;
  clearTimeout(bubbleTimer);
  speechText.textContent = text;
  speechBubble.classList.add('show');
  bubbleTimer = setTimeout(function () {
    speechBubble.classList.remove('show');
  }, ms);
}

/* 配对成功：播放当前日奶奶的 gif，随后切回静态图（素材来自该日配置） */
function playGrandmaGif(ms) {
  if (!grandmaImg) return;
  const a = (level && level.assets) || {};
  const gif = a.npcGif || 'assets/gif/first.gif';
  const png = a.npcImg || 'assets/images/first.png';
  grandmaImg.src = gif;
  clearTimeout(grandmaGifTimer);
  grandmaGifTimer = setTimeout(function () {
    grandmaImg.src = png;
  }, ms || 2200);
}

function checkGrandma() {
  if (level.n === 1) return; // 第一关由"玩中教"提示接管
  if (level.chapterIndex >= 1) return; // 第二/三日由各自台词负责（每次配对说话）
  const lines = level.grandma;
  const p = level.pairs;
  const t1 = Math.ceil(p / 3);
  const t2 = Math.ceil((p * 2) / 3);
  if (matchedCount === t1) {
    showBubble(lines[0]);
  } else if (matchedCount === t2) {
    showBubble(lines[1]);
  }
}

/* 第二日：配对成功时机器人的台词（循环，短显示不抢戏） */
const DAY2_LINES = [
  '咔！前面有口子，能走！',
  '齿轮又松了一颗……',
  '快走，别回头看。',
  '钟摆声越来越密了……',
  '再快一点！',
  '城门近了……',
  '他就在后面，别停！',
  '就差一点了！'
];
function showDay2MatchLine() {
  showBubble(DAY2_LINES[(matchedCount - 1) % DAY2_LINES.length], 1800);
}

/* 第三日：配对成功时的独白（循环，短显示不抢戏） */
const DAY3_LINES = [
  '你开口，说给记忆里的那个声音听。',
  '它没有回话……可你继续说。',
  '巧克力在嘴里化开，甜的。',
  '舷窗外，又一颗星球安静地过去了。',
  '信号越长，你就越不孤单。',
  '歌声断断续续，像在陪你。'
];
function showDay3MatchLine() {
  showBubble(DAY3_LINES[(matchedCount - 1) % DAY3_LINES.length], 1800);
}

/* 第四日：诗人台词（按配对次数推进，最终定格在"走吧"） */
const DAY4_LINES = [
  '欢迎来到永夜都！我们都在写诗！',
  '……你看到的东西，不要说出去。',
  '我贷款买了这件袍子……为了坐在诗会最后一排。',
  '他们谈论理想，但没有一个人动过。',
  '光说不够。要走。……走吧，别回头。'
];
function showDay4MatchLine() {
  showBubble(DAY4_LINES[Math.min(matchedCount - 1, DAY4_LINES.length - 1)], 2200);
}

/* 第六日：女孩台词（在配对进度的 1/4、1/2、3/4、全部 处触发） */
const DAY6_LINES = ['……你来了？', '我等你很久了。', '吃桑葚吗。', '今天天气不错。'];
function showDay6MatchLine() {
  const tp = level.totalPairs || level.pairs || 8;
  const marks = [tp / 4, tp / 2, (tp * 3) / 4, tp];
  const idx = marks.indexOf(matchedCount);
  if (idx >= 0) showBubble(DAY6_LINES[idx], 2200);
}

/* 第三日：把一个莫斯字符渲染到顶部发信栏 */
function appendMorseChar(r) {
  if (!morseCodeEl || !r || !r.morse) return;
  const group = document.createElement('span');
  group.className = 'morse-char';
  const pills = (r.morse || '').split('').map(function (s) {
    return '<i class="morse-sym ' + (s === '-' ? 'dash' : 'dot') + '"></i>';
  }).join('');
  group.innerHTML = '<span class="morse-syms">' + pills + '</span>' +
    '<span class="morse-letter">' + (r.char || '') + '</span>';
  morseCodeEl.appendChild(group);
  if (morseProgressEl) morseProgressEl.textContent = r.sent + '/' + r.total;
}

/* ================= 弹窗 ================= */
function showWin() {
  if (level.chapterIndex !== 4) audio.playWin(); // 灵台：保持寂静
  clearTimer();  // 通关停止第一日计时
  clearEscape(); // 通关停止第二日逃亡
  audio.setBgmRate(1.0);
  if (level.chapterIndex === 1) day2.onWin(); // 人物冲进光门（相机随之滚动）
  if (level.chapterIndex === 3) day4.onWin(); // 诗册全部变血红 + 金框剥落

  const ch = progress.chapters[level.chapterIndex];
  if (!ch.completed.includes(level.idx)) {
    ch.completed.push(level.idx);
    if (level.idx < LEVELS_PER_CHAPTER) {
      ch.unlocked = Math.max(ch.unlocked, level.idx + 1);
    } else {
      ch.unlocked = LEVELS_PER_CHAPTER;
    }
  }

  // 记忆关 1~8 通关获得一块拼图碎片
  let pieceMsg = '';
  if (level.type === 'memory' && level.idx >= 1 && level.idx <= JIGSAW_PIECES) {
    if (!ch.pieces.includes(level.idx)) ch.pieces.push(level.idx);
    pieceMsg = '🧩 获得第 ' + level.idx + ' 块拼图（' + ch.pieces.length + '/' + JIGSAW_PIECES + '）';
  } else if (level.type === 'jigsaw') {
    pieceMsg = '🧩 拼图完成！';
  }
  saveProgress();

  winTitle.textContent = level.chapterIndex === 4
    ? '🪞 你看见了自己。'
    : (level.chapterIndex === 5
      ? '🍇 你好呀。'
      : (level.chapterIcon + ' 第' + level.idx + '关 · ' + level.name));
  if (winStory) {
    winStory.style.display = level.chapterIndex === 4 ? 'none' : '';
    winStory.textContent = level.chapterIndex === 5 ? '第六日 · 那一天' : level.story;
  }
  if (winPieceNote) winPieceNote.textContent = pieceMsg;
  if (winFootNote) {
    winFootNote.textContent = (level.chapterIndex === 4 || level.chapterIndex === 5)
      ? ''
      : (level.chapterIndex === 3
        ? '—— 颂歌化作了血书 · 你记住了真相 ——'
        : (level.chapterIndex === 2
          ? '—— 信号又长了一寸 · 正在发向宇宙 ——'
          : (level.chapterIndex === 1
            ? '—— 城门又近了一寸 · 逃出生天 ——'
            : '—— 披风又长了一寸 · 通关成功 ——')));
  }

  // 胜利弹窗展示本关获得的拼图碎片
  if (winPiece) {
    const img = (level.assets && level.assets.jigsawImage) || 'assets/images/first_jigsaw.png';
    if (level.type === 'memory' && level.idx >= 1 && level.idx <= JIGSAW_PIECES) {
      winPiece.style.display = 'block';
      winPiece.style.backgroundImage = 'url(' + img + ')';
      winPiece.style.backgroundSize = '400% 200%';
      winPiece.style.backgroundPosition = pieceBgPos(level.idx - 1);
    } else {
      winPiece.style.display = 'none';
    }
  }

  if (level.idx >= LEVELS_PER_CHAPTER) {
    nextBtn.textContent = '🎉 已通关全部关卡 · 返回选关';
  } else {
    nextBtn.textContent = '下一关：第' + (level.idx + 1) + '关';
  }
  winModal.classList.add('show');
}

function showLose() {
  loseModal.classList.add('show');
  clearTimer(); // 失败停止计时
}

function hideModals() {
  winModal.classList.remove('show');
  loseModal.classList.remove('show');
  if (jigsawDoneModal) jigsawDoneModal.classList.remove('show');
  if (jigsawViewModal) jigsawViewModal.classList.remove('show');
  if (settingsModal) settingsModal.classList.remove('show');
}

function showToast(msg) {
  clearTimeout(toastTimer);
  toast.textContent = msg;
  toast.classList.add('show');
  toastTimer = setTimeout(function () {
    toast.classList.remove('show');
  }, 2200);
}

/* ================= 拼图关（第 9 关） ================= */
/* 碎片在整图背景中的位置百分比（4 列 × 2 行） */
function pieceBgPos(i) {
  const col = i % 4;
  const row = Math.floor(i / 4);
  return (col / 3) * 100 + '% ' + row * 100 + '%';
}

function renderJigsaw() {
  jigsawScreen.hidden = false;
  gameScreen.hidden = true;
  if (level.assets && level.assets.jigsawImage) jigsawImgSrc = level.assets.jigsawImage;

  placedPieces.clear();
  selectedPiece = null;
  placedCount = 0;

  // 补齐该日已通关记忆关的拼图碎片（兼容旧存档）
  const ch = progress.chapters[level.chapterIndex];
  let changed = false;
  for (let i = 1; i <= JIGSAW_PIECES; i++) {
    if (ch.completed.includes(i) && !ch.pieces.includes(i)) {
      ch.pieces.push(i);
      changed = true;
    }
  }
  if (changed) saveProgress();

  jigsawBoard.innerHTML = '';
  jigsawTray.innerHTML = '';

  // 底板：6 个空格子（不显示原图提示，靠拼合反馈来拼）
  for (let i = 0; i < JIGSAW_PIECES; i++) {
    const slot = document.createElement('div');
    slot.className = 'jigsaw-slot';
    slot.dataset.slot = i;
    slot.addEventListener('click', function () { onSlotClick(slot); });
    jigsawBoard.appendChild(slot);
  }

  // 托盘：该日已获得的碎片打乱摆放，未获得的显示锁。
  // 存储的碎片编号为 1~6（对应章内关卡），此处转为 0~5 的格子索引。
  const earned = (ch.pieces || [])
    .filter(function (i) { return i >= 1 && i <= JIGSAW_PIECES; })
    .map(function (i) { return i - 1; });
  shuffle(earned);
  earned.forEach(function (idx) {
    const p = document.createElement('div');
    p.className = 'jigsaw-piece';
    p.dataset.piece = idx;
    p.style.backgroundImage = 'url(' + jigsawImgSrc + ')';
    p.style.backgroundPosition = pieceBgPos(idx);
    p.addEventListener('click', function () { onPieceClick(p); });
    jigsawTray.appendChild(p);
  });
  for (let idx = 0; idx < JIGSAW_PIECES; idx++) {
    if (!earned.includes(idx)) {
      const p = document.createElement('div');
      p.className = 'jigsaw-piece locked';
      p.textContent = '🔒';
      jigsawTray.appendChild(p);
    }
  }

  pairCountEl.textContent = '拼图: 0/' + JIGSAW_PIECES;
}

function onPieceClick(p) {
  const i = Number(p.dataset.piece);
  if (placedPieces.has(i)) return;
  if (level.chapterIndex === 1) audio.playDay2Flip(); else audio.playClick();
  const prev = jigsawTray.querySelector('.jigsaw-piece.selected');
  if (prev) prev.classList.remove('selected');
  selectedPiece = i;
  p.classList.add('selected');
}

/* 拼图全部完成：展示完整大图 + 胜利音效 */
function showJigsawDone() {
  jigsawDoneImg.style.backgroundImage = 'url(' + jigsawImgSrc + ')';
  jigsawDoneModal.classList.add('show');
  audio.playWin();
  playGrandmaGif();
}

/* 拼图缩略图已并入每个章节右侧（见 renderSelect 的 .chapter-jigsaw） */

/* 打开拼图大图查看 */
function openJigsawView(img) {
  jigsawViewImg.style.backgroundImage = 'url(' + img + ')';
  jigsawViewModal.classList.add('show');
  audio.playClick();
}

function onSlotClick(slot) {
  const idx = Number(slot.dataset.slot);
  if (slot.classList.contains('filled')) return;
  if (selectedPiece === null) {
    audio.playClick();
    return;
  }
  const sel = jigsawTray.querySelector('.jigsaw-piece.selected');
  if (selectedPiece === idx) {
    // 放对：把碎片图显示到格子里
    slot.style.backgroundImage = 'url(' + jigsawImgSrc + ')';
    slot.style.backgroundPosition = pieceBgPos(idx);
    slot.classList.add('filled');
    placedPieces.add(idx);
    placedCount++;
    selectedPiece = null;
    if (sel) sel.remove();
    pairCountEl.textContent = '拼图: ' + placedCount + '/' + JIGSAW_PIECES;
    if (level.chapterIndex === 1) audio.playDay2Match(); else audio.playMatch();
    playGrandmaGif();
    if (placedCount === JIGSAW_PIECES) {
      setTimeout(showJigsawDone, 500); // 全部拼好：展示完整图片
    }
  } else {
    // 放错：失败音 + 抖动，取消选中
    if (level.chapterIndex === 1) audio.playDay2Fail(); else audio.playFail();
    selectedPiece = null;
    if (sel) sel.classList.remove('selected');
    slot.classList.add('shake');
    setTimeout(function () { slot.classList.remove('shake'); }, 500);
  }
}

/* ================= 关卡流程 ================= */
function startLevel(n) {
  const lv0 = LEVELS[n - 1];
  // 焚图过渡：跳转到 day7.html（第七日第 1 关）
  if (lv0 && lv0.type === 'burn') { location.href = 'day7.html'; return; }
  // 防御：锁定占位关卡不可进入
  if (lv0 && lv0.type === 'locked') {
    showToast('这段记忆还没有打开……');
    audio.playFail();
    return;
  }
  // 防御：前一日尚未通关的章节不可进入
  const ci = Math.floor((n - 1) / LEVELS_PER_CHAPTER);
  if (ci > 0 && !chapterFullyCompleted(ci - 1)) {
    showToast('先完成前面的记忆……');
    audio.playFail();
    return;
  }
  currentLevel = n;
  level = lv0;
  document.body.classList.remove('select-mode'); // 进入关卡：整屏缩放适配，不滚动

  hideModals();
  flippedCards = [];
  matchedCount = 0;
  mistakes = 0;
  isProcessing = false;
  gameWon = false;
  day3.stop(); // 第三日：进关时先停掉上一关的星海动画（本关需要再 setup）
  day4.stop(); // 第四日：同样先停掉上一关的诗册动画（本关需要再 setup）
  day5.stop(); // 第五日：同样先停掉上一关的古镜动画（本关需要再 setup）
  day6.stop(); // 第六日：同样先停掉上一关的桑葚树动画（本关需要再 setup）
  clearTimeout(bubbleTimer);
  speechBubble.classList.remove('show');

  // 主题随日切换（第一日暖色 / 第二日暗色）
  document.body.dataset.theme = level.theme || 'light';
  topTitle.textContent = '第' + level.idx + '关 · ' + level.name;
  homeBtn.hidden = false;
  settingsBtn.hidden = true; // 设置仅在首页显示
  selectScreen.hidden = true;
  if (grandmaEl) grandmaEl.hidden = (level.theme === 'mirror'); // 灵台：无 NPC

  // 失败弹窗文案随日
  const ch = CHAPTERS[level.chapterIndex];
  if (loseTitleEl) loseTitleEl.textContent = ch.loseTitle || '坠入永夜……';
  if (loseStoryEl) loseStoryEl.textContent = ch.loseStory || '';
  if (loseNoteEl) loseNoteEl.textContent = ch.loseNote || '';

  // 应用该日素材：NPC 图片 + 背景音乐（按日切换）
  if (level.assets) {
    if (grandmaImg && level.theme !== 'mirror') grandmaImg.src = level.assets.npcImg;
    audio.setBgm(level.assets.bgm);
  }
  audio.setBgmRate(1.0);
  audio.startBGM(); // 当前日背景音乐

  // 拼图关（第 9 关）
  if (level.type === 'jigsaw') {
    signalArea.hidden = true;
    routeArea.hidden = true;
    hymnArea.hidden = true;
    mirrorArea.hidden = true;
    windowArea.hidden = true;
    silkWrap.hidden = true;
    escapeWrap.hidden = true;
    timerEl.hidden = true;
    pairCountEl.hidden = false;
    restartBtn.hidden = false;
    gameScreen.hidden = true;
    jigsawScreen.hidden = false;
    renderJigsaw();
    showToast('第 9 关 · 拼拼图 🧩');
    fitStage();
    return;
  }

  // 记忆关：第一日蛛丝条 + 限时；第二日追逐路线 + 逃亡条；第三日舷窗星海 + 莫斯发信
  wave = 0; waveMatched = 0;
  if (level.timerMode === 'escape') {
    signalArea.hidden = true;
    routeArea.hidden = false;              // 第二日：顶部追逐路线
    hymnArea.hidden = true;
    mirrorArea.hidden = true;
    windowArea.hidden = true;
    silkWrap.hidden = true;
    timerEl.hidden = true;
    escapeWrap.hidden = false;
    escapeDrain = (100 / level.escapeSeconds) * 0.2;
    day2.setup(routeCanvas, level.totalPairs); // 障碍数 = 卡牌组数
  } else if (level.timerMode === 'morse') {
    routeArea.hidden = true;               // 第三日：顶部舷窗星海 + 莫斯发信栏
    signalArea.hidden = false;
    hymnArea.hidden = true;
    mirrorArea.hidden = true;
    windowArea.hidden = true;
    silkWrap.hidden = true;
    escapeWrap.hidden = true;
    timerEl.hidden = true;
    day3.setup(signalCanvas, level.morse); // 消息字母数 = 总组数
    if (morseCodeEl) morseCodeEl.innerHTML = '';
    if (morseProgressEl) morseProgressEl.textContent = '0/' + (level.morse || '').length;
    if (morseLabelEl) { morseLabelEl.textContent = '📡 向宇宙发送'; morseLabelEl.classList.remove('sent'); }
    showBubble('配对一组，就向宇宙发送一个信号字符 📡', 5200);
  } else if (level.timerMode === 'hymn') {
    routeArea.hidden = true;               // 第四日：顶部永夜都诗册（颂歌→血书）
    signalArea.hidden = true;
    mirrorArea.hidden = true;
    windowArea.hidden = true;
    silkWrap.hidden = true;
    escapeWrap.hidden = true;
    timerEl.hidden = true;
    hymnArea.hidden = false;
    day4.setup(hymnCanvas, level.totalPairs, level.idx - 1); // 本关展示的诗句（第几关 → 第几句）
    showBubble('欢迎来到永夜都！我们都在写诗！', 5200);
  } else if (level.timerMode === 'mirror') {
    routeArea.hidden = true;               // 第五日：顶部古镜（拭雾见己）
    signalArea.hidden = true;
    hymnArea.hidden = true;
    windowArea.hidden = true;
    silkWrap.hidden = true;
    escapeWrap.hidden = true;
    timerEl.hidden = true;
    mirrorArea.hidden = false;
    day5.setup(mirrorCanvas, level.totalPairs);
  } else if (level.timerMode === 'mulberry') {
    routeArea.hidden = true;               // 第六日：顶部窗外桑葚树
    signalArea.hidden = true;
    hymnArea.hidden = true;
    mirrorArea.hidden = true;
    silkWrap.hidden = true;
    escapeWrap.hidden = true;
    timerEl.hidden = true;
    windowArea.hidden = false;
    day6.setup(windowCanvas, level.totalPairs);
  } else {
    signalArea.hidden = true;
    routeArea.hidden = true;
    hymnArea.hidden = true;
    mirrorArea.hidden = true;
    windowArea.hidden = true;
    silkWrap.hidden = false;
    escapeWrap.hidden = true;
  }
  pairCountEl.hidden = false;
  restartBtn.hidden = false;
  gameScreen.hidden = false;
  jigsawScreen.hidden = true;

  updateUI();
  renderGrid(buildDeck(level));
  showToast(level.chapterTitle + ' · ' + level.name);

  // 计时：第一日限时（超时奶奶安慰）；第二日逃亡（归零失败）；第三日无时限（静静地漂）
  clearTimer();
  if (level.timerMode === 'escape') startEscape();
  else if (level.timerMode === 'morse') { /* 无时限 */ }
  else startTimer(level.timeLimit || 0);

  // 第一关（第一日）：直接开玩，"玩中教"（NPC 在旁提示）
  if (n === 1) {
    tutorialFirstFlip = false;
    tutorialMismatch = false;
    showBubble('点开一张牌，看看是什么图案');
  }
  fitStage();
}

function resetLevel() {
  hideModals();
  if (!level || currentLevel < 1) { goSelect(); return; } // 防御：不在关卡态则回选关
  if (level.type === 'jigsaw') {
    renderJigsaw(); // 拼图关重新开局
    return;
  }
  flippedCards = [];
  matchedCount = 0;
  mistakes = 0;
  isProcessing = false;
  gameWon = false;
  clearTimeout(bubbleTimer);
  speechBubble.classList.remove('show');
  level.maxMistakes = LEVELS[currentLevel - 1].maxMistakes; // 还原容错基数
  if (level.n === 1) {
    tutorialFirstFlip = false;
    tutorialMismatch = false;
    showBubble('点开一张牌，看看是什么图案');
  }
  updateUI();
  renderGrid(buildDeck(level));
  // 重新计时
  if (level.timerMode === 'escape') {
    wave = 0; waveMatched = 0;
    day2.reset();
    startEscape();
  } else if (level.timerMode === 'morse') {
    wave = 0; waveMatched = 0;
    day3.reset(); // 星海继续漂，只清信号与消息进度
    if (morseCodeEl) morseCodeEl.innerHTML = '';
    if (morseProgressEl) morseProgressEl.textContent = '0/' + (level.morse || '').length;
    if (morseLabelEl) { morseLabelEl.textContent = '📡 向宇宙发送'; morseLabelEl.classList.remove('sent'); }
  } else if (level.timerMode === 'hymn') {
    wave = 0; waveMatched = 0;
    day4.reset(); // 诗册重新摊开成金色颂歌
    startTimer(level.timeLimit || 0); // 重新计时：时间到即失败（不给额外时间）
  } else if (level.timerMode === 'mirror') {
    wave = 0; waveMatched = 0;
    day5.reset(); // 古镜重新蒙上浓雾
  } else if (level.timerMode === 'mulberry') {
    wave = 0; waveMatched = 0;
    day6.reset(); // 桑葚树重新回到雨夜光秃
  } else {
    startTimer(level.timeLimit || 0);
  }
  fitStage();
}

/* ================= 选关界面（每日分章，各自 9 关） ================= */
/* 剧情推进：章节按日依次解锁——完成前一日的全部 9 关后，下一日开放；
 * 前六日为记忆日；第七日·焚图：第 1 关 = 焚图过渡动画（打开 day7.html），第 2~9 关锁定。 */

/* 章节 ci 是否已全部通关（决定下一章是否开放） */
function chapterFullyCompleted(ci) {
  const c = progress.chapters[ci];
  if (!c || !Array.isArray(c.completed)) return false;
  for (let i = 1; i <= LEVELS_PER_CHAPTER; i++) {
    if (!c.completed.includes(i)) return false;
  }
  return true;
}

function renderSelect() {
  chapterBlocks.innerHTML = '';
  document.body.dataset.theme = 'light'; // 选关页统一暖色

  CHAPTERS.forEach(function (ch, ci) {
    const chapterAvailable = ci === 0 || chapterFullyCompleted(ci - 1); // 前一日完成才开放本日
    const block = document.createElement('div');
    block.className = 'chapter' + (chapterAvailable ? '' : ' chapter-locked');

    // 左：章节标题 + 关卡
    const main = document.createElement('div');
    main.className = 'chapter-main';
    const title = document.createElement('div');
    title.className = 'chapter-title';
    title.textContent = ch.icon + ' ' + ch.title + (chapterAvailable ? '' : ' 🔒');
    main.appendChild(title);

    const row = document.createElement('div');
    row.className = 'chapter-levels';

    const p = progress.chapters[ci];
    for (let idx = 1; idx <= LEVELS_PER_CHAPTER; idx++) {
      const lv = LEVELS[ci * LEVELS_PER_CHAPTER + (idx - 1)]; // 该关配置
      const btn = document.createElement('button');
      btn.className = 'level-btn';
      btn.textContent = idx;
      btn.dataset.level = idx;

      if (!chapterAvailable) {
        // 整章未开放：全部显示锁
        btn.classList.add('locked');
        btn.textContent = '🔒';
      } else if (lv && lv.type === 'burn') {
        // 第七日第 1 关：焚图过渡
        btn.textContent = '🔥';
        if (p.completed.includes(idx)) {
          btn.classList.add('done');
          btn.textContent = '✓';
        } else if (idx === p.unlocked) {
          btn.classList.add('current');
        }
      } else if (lv && lv.type === 'locked') {
        // 第七日后续：锁定占位
        btn.classList.add('locked');
        btn.textContent = '🔒';
      } else {
        if (p.completed.includes(idx)) {
          btn.classList.add('done');
          btn.textContent = '✓' + idx;
        }
        if (idx > p.unlocked) {
          btn.classList.add('locked');
          btn.textContent = '🔒';
        } else if (idx === p.unlocked && !p.completed.includes(idx)) {
          btn.classList.add('current');
        }
      }

      btn.addEventListener('click', function () {
        if (!chapterAvailable) {
          showToast('先完成前面的记忆……');
          audio.playFail();
          return;
        }
        if (lv && lv.type === 'burn') {
          location.href = 'day7.html'; // 焚图过渡页（第七日·第一关）
          return;
        }
        if (lv && lv.type === 'locked') {
          showToast('这段记忆还没有打开……');
          audio.playFail();
          return;
        }
        if (idx > p.unlocked) {
          showToast('先完成前面的关卡，再解锁这里');
          audio.playFail();
          return;
        }
        startLevel(ci * LEVELS_PER_CHAPTER + idx); // 进入关卡保持静音（无音效）
      });

      row.appendChild(btn);
    }

    main.appendChild(row);
    block.appendChild(main);

    // 右：该日对应的拼图
    const jigImg = (ch.assets && ch.assets.jigsawImage) || '';
    if (jigImg) {
      const jigDone = progress.chapters[ci].completed.includes(LEVELS_PER_CHAPTER);
      const jig = document.createElement('div');
      jig.className = 'chapter-jigsaw';
      const thumb = document.createElement('div');
      thumb.className = 'jigsaw-thumb' + (jigDone && chapterAvailable ? ' done' : '');
      if (jigDone && chapterAvailable) {
        thumb.style.backgroundImage = 'url(' + jigImg + ')';
        thumb.title = ch.title + ' 拼图';
        thumb.addEventListener('click', function () {
          openJigsawView(jigImg);
        });
      } else {
        thumb.textContent = '🔒';
      }
      const label = document.createElement('span');
      label.className = 'jigsaw-day-label';
      label.textContent = '第' + (ci + 1) + '日';
      jig.appendChild(thumb);
      jig.appendChild(label);
      block.appendChild(jig);
    }

    chapterBlocks.appendChild(block);
  });
}

function goSelect() {
  hideModals();
  clearTimer();   // 回选关停止第一日计时
  clearEscape();  // 回选关停止第二日逃亡
  audio.setBgmRate(1.0);
  currentLevel = 0;
  topTitle.textContent = '七日黄粱';
  day3.stop(); // 第三日：离开关卡停止星海动画
  day4.stop(); // 第四日：离开关卡停止诗册动画
  day5.stop(); // 第五日：离开关卡停止古镜动画
  day6.stop(); // 第六日：离开关卡停止桑葚树动画
  signalArea.hidden = true;
  routeArea.hidden = true;
  hymnArea.hidden = true;
  mirrorArea.hidden = true;
  windowArea.hidden = true;
  silkWrap.hidden = true;
  escapeWrap.hidden = true;
  timerEl.hidden = true;
  pairCountEl.hidden = true;
  restartBtn.hidden = true;
  homeBtn.hidden = true;
  settingsBtn.hidden = false;
  selectScreen.hidden = false;
  gameScreen.hidden = true;
  jigsawScreen.hidden = true;
  document.body.classList.add('select-mode'); // 选关页允许向下滚动
  if (grandmaEl) grandmaEl.hidden = true; // 选关页不显示 NPC
  renderSelect();
  audio.setBgm('assets/audio/home.mp3'); // 首页播放专属音乐（素材就绪后自动续播）
  audio.startBGM(); // 首页自动播放，无须点击（受浏览器自动播放策略限制时，首次触碰仍会补开）
  audio.playClick();
  fitStage();
}

/* ================= 事件绑定 ================= */
restartBtn.addEventListener('click', resetLevel);
winRestartBtn.addEventListener('click', resetLevel);
loseRetryBtn.addEventListener('click', resetLevel);
jigsawDoneBtn.addEventListener('click', function () {
  jigsawDoneModal.classList.remove('show');
  showWin();
});
jigsawViewClose.addEventListener('click', function () {
  jigsawViewModal.classList.remove('show');
  audio.playClick();
});
nextBtn.addEventListener('click', function () {
  if (level && level.idx >= LEVELS_PER_CHAPTER) {
    goSelect(); // 本日最后一关（拼图关）完成 → 回选关
  } else {
    startLevel(currentLevel + 1);
  }
});
winHomeBtn.addEventListener('click', goSelect);
loseHomeBtn.addEventListener('click', goSelect);
homeBtn.addEventListener('click', goSelect);
muteBtn.addEventListener('click', function () {
  const muted = !audio.muted;
  audio.setMuted(muted);
  muteBtn.textContent = muted ? '🔇' : '🔊';
});

/* ================= 设置（首页） ================= */
function updateCrackUI() {
  const cracked = localStorage.getItem(CRACKED_KEY) === '1';
  if (crackBtn) {
    crackBtn.textContent = cracked ? '✅ 破解版 · 已开启' : '🔓 破解版';
    crackBtn.classList.toggle('cracked', cracked);
  }
  if (crackNote) {
    crackNote.textContent = cracked
      ? '再次点击可取消破解版（进度将重置为全新存档）'
      : '点击后一键解锁全部关卡（通关状态）';
  }
}
function openSettings() {
  updateCrackUI();
  settingsModal.classList.add('show');
  audio.playClick();
}
function closeSettings() {
  settingsModal.classList.remove('show');
  audio.playClick();
}
/* 破解版开关：开启 = 一键通关；已开启时再点 = 取消（移除标记并重置进度为全新存档） */
function toggleCracked() {
  if (localStorage.getItem(CRACKED_KEY) === '1') {
    // 取消破解版：移除标记 + 重置为全新存档（回到第一日第一关）
    localStorage.removeItem(CRACKED_KEY);
    progress = { chapters: CHAPTERS.map(function () { return blankChapter(); }) };
    saveProgress();
    renderSelect();
    closeSettings();
    showToast('已退出破解版，进度已重置');
    audio.playClick();
    return;
  }
  localStorage.setItem(CRACKED_KEY, '1');
  applyCrackedProgress();
  renderSelect();
  closeSettings();
  showToast('破解版已开启：全部关卡通关 ✨');
  audio.playWin();
}
settingsBtn.addEventListener('click', openSettings);
settingsCloseBtn.addEventListener('click', closeSettings);
crackBtn.addEventListener('click', toggleCracked);

// 移动端需用户手势解锁音频（autoplay 策略）
document.addEventListener('touchstart', () => audio.unlock(), { once: true });
document.addEventListener('click', () => audio.unlock(), { once: true });

/* ================= 初始化 ================= */
audio.init(); // 加载风铃素材（失败则兜底合成音）

// 破解版标记存在时，确保进度保持全部通关状态
if (localStorage.getItem(CRACKED_KEY) === '1') applyCrackedProgress();

// 从焚图过渡页（day7.html）返回：标记第七日第 1 关已完成
(function () {
  const q = new URLSearchParams(location.search);
  if (q.get('burnDone') === '1' && progress.chapters[6]) {
    const ch7 = progress.chapters[6];
    if (!ch7.completed.includes(1)) ch7.completed.push(1);
    ch7.unlocked = Math.max(ch7.unlocked || 1, 1);
    saveProgress();
  }
})();

goSelect(); // 默认停留在选关界面
