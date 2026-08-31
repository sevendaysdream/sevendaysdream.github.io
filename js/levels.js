/* js/levels.js
 * 《七日黄粱》关卡配置
 *
 * 统一架构：每天（章节）固定 9 关 = 8 关记忆配对（由易到难）+ 第 9 关拼图。
 * 难度曲线：每日 8 关记忆配对从易到难递进（卡牌对数 / 波数 / 限时 / 消息长度 随日主题各有侧重），
 * 第 9 关拼图作为当日收尾。当前七日：前六日为记忆日，第七日·焚图为过渡
 * （第 1 关 = 焚图动画，第 2~9 关锁定占位）。
 */

export const LEVELS_PER_CHAPTER = 9;  // 每日 9 关 = 8 关记忆配对 + 第 9 关拼图
export const TOTAL_LEVELS = LEVELS_PER_CHAPTER * 7; // 前六日（每日 9 关）+ 第七日·焚图（第 1 关动画 + 8 个锁定占位）

/* ============ 章节 ============ */
export const CHAPTERS = [
  {
    title: '第一日 · 云叶镇',
    icon: '🏡',
    theme: 'light',
    timerMode: 'comfort', // 超时：奶奶安慰，重新给时间继续玩
    loseTitle: '坠入永夜……',
    loseStory: '蛛丝断了，你被黑暗吞没了。',
    loseNote: '再试一次，奶奶还等着你。',
    // 每日专属素材（按日期命名 first/second/...）
    assets: {
      bgm: 'assets/audio/first.mp3',          // 该日背景音乐
      npcImg: 'assets/images/first.png',      // 该日 NPC 静态图（奶奶）
      npcGif: 'assets/gif/first.gif',         // 该日 NPC 动图（配对成功时播放）
      jigsawImage: 'assets/images/first_jigsaw.png' // 该日拼图（第 9 关拼图关用）
    },
    grandma: [
      '这团线真暖和……就像你小时候的手。',
      '织好了……是件披风。披上它，路上就不会冷了。',
      '去吧，去永夜都找答案。奶奶在这里等你回来。'
    ],
    emojis: ['🌾', '☁️', '🪷', '🌅', '🍃', '🏠', '🌄', '🕊️', '🌺', '🍂', '🎋', '🐦']
  },
  {
    title: '第二日 · 浮金城',
    icon: '🏰',
    theme: 'dark',
    timerMode: 'escape', // 逃亡时间：配对加时，归零被监管者抓住（失败）
    loseTitle: '监管者抓住了你……',
    loseStory: '你没能逃出浮金城。',
    loseNote: '别灰心，再试一次，城还亮着灯。',
    assets: {
      bgm: 'assets/audio/second.mp3',         // 该日背景音乐
      npcImg: 'assets/gif/second.gif',        // 该日 NPC（机器人，动图）
      npcGif: 'assets/gif/second.gif',
      jigsawImage: 'assets/images/second_jigsaw.png' // 该日拼图
    },
    grandma: [
      '齿轮还在转……你走得动吗？',
      '钟摆声越来越密了，别停。',
      '城门就在前面……替我逃出去。'
    ],
    emojis: ['⚙️', '⏳', '🔧', '🕰️', '💰', '⛓️', '🔩', '💎', '🧲', '🔑', '⚖️', '🗝️']
  },
  {
    title: '第三日 · 歌者号',
    icon: '🚀',
    theme: 'space',
    timerMode: 'morse', // 星际信号：配对一次发一个莫斯字符，整关拼成一句话发向宇宙（无时限、不失败）
    loseTitle: '……无人应答',
    loseStory: '信号消失在星空深处。',
    loseNote: '没关系，宇宙还在听。',
    assets: {
      bgm: 'assets/audio/third.mp3',          // 该日背景音乐
      npcImg: 'assets/images/third.png',      // 该日 NPC 静态图（歌者号乘员）
      npcGif: 'assets/gif/third.gif',         // 该日 NPC 动图（配对成功时播放）
      jigsawImage: 'assets/images/third_jigsaw.png' // 该日拼图
    },
    grandma: [
      '舷窗外一颗颗星球都空着……',
      '只有巧克力是暖的。掰一块，含在嘴里。',
      '你对着记忆中的声音说话，它轻轻应了一声。'
    ],
    emojis: ['⭐', '🌌', '🪐', '🌕', '☄️', '🛰️', '🌠', '🛸', '💫', '🌑', '🔭', '🚀']
  },
  {
    title: '第四日 · 永夜都',
    icon: '🕯️',
    theme: 'hymn',
    timerMode: 'hymn', // 颂歌→血书：配对成功让诗句逐渐化为血书真相；仅以时间为失败条件（超时即失败）
    loseTitle: '颂歌烧成了灰烬……',
    loseStory: '你没能从永夜都走出去。',
    loseNote: '再试一次，诗册还会重新摊开。',
    assets: {
      bgm: 'assets/audio/fourth.mp3',          // 该日背景音乐
      npcImg: 'assets/images/fourth.png',      // 该日 NPC 静态图（诗人）
      npcGif: 'assets/images/fourth.png',      // 暂无动图：配对成功时保持静态（避免 404）
      jigsawImage: 'assets/images/fourth_jigsaw.png' // 该日拼图
    },
    grandma: [
      '欢迎来到永夜都！我们都在写诗！',
      '……你看到的东西，不要说出去。',
      '我贷款买了这件袍子……为了坐在诗会最后一排。',
      '他们谈论理想，但没有一个人动过。',
      '光说不够。要走。……走吧，别回头。'
    ],
    emojis: ['🕯️', '📜', '🖋️', '🏛️', '🌃', '🗝️', '🪶', '🍷', '👑', '🌙', '🥂', '🕰️']
  },
  {
    title: '第五日 · 灵台',
    icon: '🪞',
    theme: 'mirror',
    timerMode: 'mirror', // 古镜拭雾：配对成功雾散镜清；无时限、无失败、无NPC
    loseTitle: '',
    loseStory: '',
    loseNote: '',
    assets: {
      bgm: 'assets/audio/fifth.mp3',          // 该日背景音乐
      npcImg: 'assets/images/first.png',      // 无 NPC：不会显示（占位，避免 404）
      npcGif: 'assets/images/first.png',
      jigsawImage: 'assets/images/fifth_jigsaw.png' // 该日拼图（第 9 关拼图关用）
    },
    grandma: [], // 无对话
    emojis: ['👤', '🪞', '💧', '☀️', '🌫️', '✨', '🌈', '🕊️']
  },
  {
    title: '第六日 · 那一天',
    icon: '👧',
    theme: 'mulberry',
    timerMode: 'mulberry', // 窗外桑葚树：配对成功树熟一分；无时限、无失败
    loseTitle: '',
    loseStory: '',
    loseNote: '',
    assets: {
      bgm: 'assets/audio/sixth.mp3',          // 该日背景音乐
      npcImg: 'assets/images/sixth.png',      // 该日 NPC（女孩，像素图）
      npcGif: 'assets/images/sixth.png',
      jigsawImage: 'assets/images/sixth_jigsaw.png' // 该日拼图（第 9 关拼图关用）
    },
    grandma: [
      '……你来了？',
      '我等你很久了。',
      '吃桑葚。',
      '今天天气不错。'
    ],
    emojis: ['🌱', '🌿', '🌳', '🍇', '☔', '☀️', '🌙', '💜']
  },
  {
    title: '第七日 · 七日黄粱',
    icon: '🔥',
    theme: 'burn',
    timerMode: 'burn', // 焚图过渡：第 1 关 = 拼图燃烧动画（无牌阵），后续关卡锁定
    loseTitle: '',
    loseStory: '',
    loseNote: '',
    assets: {
      bgm: 'assets/audio/home.mp3',        // 该日背景音乐（过渡页自带动画，无 BGM 需求）
      npcImg: 'assets/images/first.png',   // 占位，不会显示
      npcGif: 'assets/images/first.png',
      jigsawImage: ''                      // 无拼图
    },
    grandma: [], // 无对话
    emojis: ['🔥', '🕯️', '🌫️', '🍂', '🌒', '🖤', '✦', '·']
  }
];

/* ============ 每日关卡名 / 剧情 ============ */
const CHAPTER_LEVEL_NAMES = [
  ['云叶镇', '木匠铺', '纺织坊', '井台边', '晒谷场', '茶馆', '谷仓', '外婆家', '村口老槐'],
  ['齿轮门', '钟表巷', '熔炉房', '金库', '铁匠铺', '铸币厂', '钟楼顶', '城主府', '城门'],
  ['信号舱', '巧克力库', '瞭望舷窗', '广播室', '海洋星球', '镜面星球', '彗星带', '黑洞边缘', '星图深处'],
  ['永夜门', '诗会堂', '金炉街', '歌剧院', '贵族庭院', '烛光巷', '当铺', '钟楼', '地下街'],
  ['镜前', '蒙雾', '拭尘', '映形', '见影', '明心', '凝神', '观照', '自见'],
  ['雨窗', '新芽', '青果', '丰枝', '红云', '露重', '月下', '星满', '熟时'],
  ['焚图', '？？？', '？？？', '？？？', '？？？', '？？？', '？？？', '？？？', '？？？']
];
const CHAPTER_LEVEL_STORIES = [
  [
    '奶奶还在门口，等你把披风带回家。',
    '刨花卷着木香，像晒过太阳的旧时光。',
    '梭子来回，把日子织成布。',
    '井水映着天，也映着赶路的人。',
    '金黄的谷粒，落了一地的秋天。',
    '一盏粗茶，暖了三里路。',
    '谷仓里麦香扑鼻，是秋天攒下的底气。',
    '外婆家的窗还亮着，等你带回那件披风。',
    '老槐树下，风铃响了第一声。'
  ],
  [
    '齿轮咬合，发出一声轻响。',
    '钟摆来回，像在催促赶路的人。',
    '熔炉的火光，映红了半条街。',
    '金库的锁链沉甸甸的。',
    '铁匠铺里叮叮当当，敲着夜色。',
    '铸币厂的机器还在吐钱，却没人来取。',
    '钟楼顶上，指针正对着逃跑的方向。',
    '城主府的灯还亮着，门却虚掩。',
    '城门大开，天光从缝里漏进来。'
  ],
  [
    '信号舱里，杂音沙沙地响。',
    '巧克力库的暖光，是船上唯一的热。',
    '舷窗外，一颗星球刚刚过去。',
    '广播里断断续续的歌声，是谁在唱？',
    '那颗星球全是海洋，却没有一条船。',
    '镜面星球倒映出你自己，那是唯一的旅伴。',
    '彗星拖着长尾划过，像一封没人签收的信。',
    '黑洞边缘，时间被拉得很长很长。',
    '星图展开，航线指向无人的深空。'
  ],
  [
    '城门上镀着金字：这座城市永远光明。',
    '诗会堂里，人人都在念赞美诗。',
    '金炉街的火光，照着镀金的墙。',
    '歌剧院里，掌声比歌声还响。',
    '贵族庭院里，袍子底下藏着旧债。',
    '烛光巷深处，有人在低声记账。',
    '当铺的柜台很高，赎金是一辈子的自由。',
    '钟楼的钟从不报时，只敲给睡着的人听。',
    '地下街没有灯，却有最真的诗。'
  ],
  // 第五日 · 灵台：无旁白、无对话——只有镜面（通关弹窗配文留空）
  ['', '', '', '', '', '', '', '', ''],
  // 第六日 · 那一天：窗外桑葚树，随配对成熟（通关弹窗副标题在 showWin 里固定为"第六日 · 那一天"）
  [
    '雨夜，窗外有一棵光秃秃的树。',
    '叶子悄悄长出来了。',
    '青色的小果冒了头。',
    '果实一点点饱满。',
    '红色漫上了枝头。',
    '露水在叶尖上，摇摇晃晃不肯落。',
    '雨停了，月光落下来。',
    '星星落进窗外的树冠里，一颗一颗。',
    '满树紫黑的桑葚，在月光下发光。'
  ],
  // 第七日 · 焚图：只有第 1 关（焚图过渡动画），后续关卡锁定占位
  [
    '拼图在火焰里一张张褪色……风铃声慢慢停了。',
    '', '', '', '', '', '', '', ''
  ]
];

/* ============ 每日关卡配置（第 9 关为拼图） ============ */
/* 难度曲线总览（每日 8 关记忆配对由易到难，第 9 关拼图收尾）：
 *   第一日 舒适：卡牌对数 2→6 递增，超时奶奶安慰（无失败压力）→ 温和爬坡
 *   第二日 逃亡：波数 1→3 递增 + 逃亡预算逐级收紧 → 限时压迫感渐强
 *   第三日 莫斯：波数 1→4 递增，消息逐关变长（8→32 字母）→ 耐性渐增
 *   第四日 颂歌：固定 4×4，限时逐关递减（45→24s）→ 超时即败的紧张感渐强
 *   第五/六日 静观：波数 1→3 递增（无时限无失败）→ 只在配对量上递进
 */
const CHAPTER_LEVEL_CONFIGS = [
  // 第一日 · 云叶镇：卡牌对数由易到难（2→6 对，每档重复一次巩固），单波；
  // 第一日舒适计时（超时奶奶安慰）——限时=对数×5s，随对数同步放宽，主打"温柔爬坡"。
  [
    { pairs: 2, waves: 1 }, { pairs: 3, waves: 1 }, { pairs: 4, waves: 1 },
    { pairs: 4, waves: 1 }, { pairs: 5, waves: 1 }, { pairs: 5, waves: 1 },
    { pairs: 6, waves: 1 }, { pairs: 6, waves: 1 },
    { jigsaw: true }
  ],
  // 第二日 · 浮金城：始终 4×4（每波 8 对），难度靠"波数 + 限时"；
  // 波数 1→2→3（总配对 8→16→24 组），同波数下逃亡预算逐级收紧；
  // 追逐路线上的障碍数 = 卡牌组数 = pairs×waves（1 组配对消 1 个）。
  [
    { pairs: 8, waves: 1, escape: 60 },
    { pairs: 8, waves: 1, escape: 48 },
    { pairs: 8, waves: 2, escape: 68 },
    { pairs: 8, waves: 2, escape: 58 },
    { pairs: 8, waves: 2, escape: 48 },
    { pairs: 8, waves: 3, escape: 62 },
    { pairs: 8, waves: 3, escape: 52 },
    { pairs: 8, waves: 3, escape: 44 },
    { jigsaw: true }
  ],
  // 第三日 · 歌者号：始终 4×4（每波 8 对 = 16 张卡）；难度靠“波数”上来——
  // 4×4 全部配对完后，会再生成新的 4×4 卡牌组（波）。
  // 每配对一组发一个莫斯字符，整关（跨波连续）拼成一句发向宇宙的讯息。
  // 每波 8 对 = 8 个字母，消息总字母数 = 8 × 波数（8→16→24→32）；无时限、不失败，静静地漂。
  [
    { pairs: 8, waves: 1, morse: 'SOMEBODY' },                 // 有人吗？
    { pairs: 8, waves: 1, morse: 'ISANYONE' },                 // 有人在吗……
    { pairs: 8, waves: 2, morse: 'ISANYONEOUTTHERE' },         // 有人在外面吗？
    { pairs: 8, waves: 2, morse: 'SOMEBODYANYWHERE' },         // 某个地方，某个人
    { pairs: 8, waves: 3, morse: 'DARKNESSDRIFTINGSTARLESS' }, // 漂流于无星的黑暗
    { pairs: 8, waves: 3, morse: 'MEMORIESDRIFTINGSOLITUDE' }, // 记忆，漂流在孤独里
    { pairs: 8, waves: 4, morse: 'THESAMESKYOVERUSANDSEASBENEATHUS' }, // 同一片天，海在脚下
    { pairs: 8, waves: 4, morse: 'MEMORIESARETHESTARLIGHTWECARRYON' }, // 记忆是随身携带的星光
    { jigsaw: true }
  ],
  // 第四日 · 永夜都：每关固定 4×4（8 对）——
  // 诗册每关展示一句金色颂歌，随配对进度逐渐“融化”变血红（真相浮现）；
  // 配对满 8 次通关：整句化为血书 + 中央浮现“光说不够。要走。”+ 金框剥落。
  // 配对失败出现裂纹 / 金饰剥落（仅视觉反馈，不失败）；只以时间为失败条件（超时即失败）。
  // 难度曲线：单波 8 对不变，靠限时逐关递减（45→24s）制造渐强的紧张感。
  [
    { pairs: 8, waves: 1, limit: 45 },
    { pairs: 8, waves: 1, limit: 40 },
    { pairs: 8, waves: 1, limit: 36 },
    { pairs: 8, waves: 1, limit: 33 },
    { pairs: 8, waves: 1, limit: 30 },
    { pairs: 8, waves: 1, limit: 28 },
    { pairs: 8, waves: 1, limit: 26 },
    { pairs: 8, waves: 1, limit: 24 },
    { jigsaw: true }
  ],
  // 第五日 · 灵台：每关固定 4×4（8 对）——
  // 古镜雾气随配对进度消散（8 档）、天空由阴转晴；无时限、无失败、无NPC。
  // 难度曲线：波数 1→3（总配对 8→24 组），8 档雾散进度按总组数均匀铺开（跨波逐渐放晴）。
  // 第 9 关为拼图关（fifth_jigsaw.png）。
  [
    { pairs: 8, waves: 1 },
    { pairs: 8, waves: 1 },
    { pairs: 8, waves: 2 },
    { pairs: 8, waves: 2 },
    { pairs: 8, waves: 2 },
    { pairs: 8, waves: 3 },
    { pairs: 8, waves: 3 },
    { pairs: 8, waves: 3 },
    { jigsaw: true }
  ],
  // 第六日 · 那一天：每关固定 4×4（8 对）——
  // 窗外桑葚树随配对进度成熟（8 档）、天气由雨转晴转月光；无时限、无失败。
  // 难度曲线：波数 1→3（总配对 8→24 组），8 档成熟进度按总组数均匀铺开（跨波逐渐熟透）。
  // 第 9 关为拼图关（sixth_jigsaw.png）。
  [
    { pairs: 8, waves: 1 },
    { pairs: 8, waves: 1 },
    { pairs: 8, waves: 2 },
    { pairs: 8, waves: 2 },
    { pairs: 8, waves: 2 },
    { pairs: 8, waves: 3 },
    { pairs: 8, waves: 3 },
    { pairs: 8, waves: 3 },
    { jigsaw: true }
  ],
  // 第七日 · 焚图：第 1 关 = 焚图过渡动画（无牌阵），第 2~9 关锁定占位（剧情未展开）。
  [
    { burn: true },
    { locked: true }, { locked: true }, { locked: true },
    { locked: true }, { locked: true }, { locked: true },
    { locked: true }, { locked: true }
  ]
];

// 全局关卡号 → 章节（0 起）
function chapterIndex(n) {
  return Math.floor((n - 1) / LEVELS_PER_CHAPTER);
}

/* ============ 构建关卡 ============ */
export function buildLevels() {
  const out = [];
  for (let g = 1; g <= TOTAL_LEVELS; g++) {
    const ci = chapterIndex(g);
    const idx = ((g - 1) % LEVELS_PER_CHAPTER) + 1; // 章内序号 1..9
    const ch = CHAPTERS[ci];
    const cfg = CHAPTER_LEVEL_CONFIGS[ci][idx - 1] || {};
    const isJig = !!cfg.jigsaw;
    const isBurn = !!cfg.burn;     // 第七日：焚图过渡动画
    const isLocked = !!cfg.locked; // 第七日：锁定占位
    const playable = !(isJig || isBurn || isLocked);
    const pairs = playable ? (cfg.pairs || 0) : 0;    // 每波对数（第二日固定 8）
    const waves = playable ? (cfg.waves || 1) : 0;
    out.push({
      n: g,                 // 全局序号 1..63
      idx,                  // 章内序号 1..9
      chapterIndex: ci,
      chapterTitle: ch.title,
      chapterIcon: ch.icon,
      theme: ch.theme,
      timerMode: ch.timerMode,
      assets: ch.assets,
      name: CHAPTER_LEVEL_NAMES[ci][idx - 1],
      story: CHAPTER_LEVEL_STORIES[ci][idx - 1],
      pairs,
      waves,
      totalPairs: pairs * waves,       // 总组数（第二日=障碍数，第四日=诗行融化步数，五/六日=档位基准）
      cols: Math.min(Math.max(pairs, 2), 4), // 横排最多 4 列
      maxMistakes: playable ? (cfg.maxMistakes || (pairs + 2)) : 0, // 第一日"奶奶帮翻"容错；第四日不按错误次数失败
      type: isJig ? 'jigsaw' : isBurn ? 'burn' : isLocked ? 'locked' : 'memory',
      timeLimit: playable ? (ch.timerMode === 'morse' || ch.timerMode === 'mirror' || ch.timerMode === 'mulberry' ? 0 : (cfg.limit || pairs * 5)) : 0, // 第一日：每对 5 秒（可用 limit 覆盖）；第四日：limit 逐关递减；第三/五/六日无时限
      escapeSeconds: playable ? (cfg.escape || 40) : 0,  // 第二日：逃亡预算
      morse: playable ? (cfg.morse || '') : '',          // 第三日：本关发向宇宙的莫斯消息
      emojis: ch.emojis,
      grandma: ch.grandma
    });
  }
  return out;
}

export const LEVELS = buildLevels();
