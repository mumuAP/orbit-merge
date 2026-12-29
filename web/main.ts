import "@fontsource/orbitron/latin-900.css";
import "@fontsource-variable/space-grotesk/index.css";
import "./ui/style.css";
import { streak, milestones } from "./profile.ts";
import { panel, audit, tamper } from "./ui/audit.ts";
import { sound, toggleSound, cue } from "./ui/sound.ts";
import { sky } from "./ui/sky.ts";
import { tr as t, zh, toggle, mode, tile, error } from "./i18n/index.ts";
import * as net from "./chain/index.ts";
import {
  initial_board,
  apply_move,
  pack,
  result,
  daySeed,
  unpack,
  type State,
  type Trace,
} from "./engine/index.ts";
import * as c from "./engine/constants.ts";
const el = (q: string) => document.querySelector<HTMLElement>(q)!;
const app = el("#app"),
  modal = document.querySelector("dialog")!,
  out = el("output");
const paint = sky(document.querySelector("canvas")!);
let view = "home",
  busy = false,
  notice = 0,
  lastError = "",
  today = net.today(),
  day = today,
  mods = [0, 0];
let rows: net.Entry[] = [],
  left = 5,
  tx = "",
  speed = 2,
  timer = 0,
  playing = false,
  path: number[] = [];
let run: net.Run | undefined,
  state: State | undefined,
  step = 0,
  selected = 0,
  loaded = "",
  connected = false;
const icons = ["☼", "✧", "≋", "✹"];
const icon = (i: number) => `<span class="icon m${i}">${icons[i]}</span>`;
const short = (x: string) =>
  x.length > 16 ? x.slice(0, 5) + "…" + x.slice(-4) : x;
const esc = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const btn = (id: string, text: string, cls = "", off = false) =>
  `<button id="${id}" class="${cls}" ${off ? "disabled" : ""}>${text}</button>`;
const big = (id: string, text: string, off = false) =>
  btn(id, text + "<span>↗</span>", "primary", off);
const desc = (i: number) =>
  [
    t("Classic orbit. 10% chance of a 4.", "常规轨道，出现 4 的概率为 10%。"),
    t("More fours. The chance rises to 18%.", "出现 4 的概率升至 18%。"),
    t("An extra tile every 24 moves.", "每 24 步多生成一颗星。"),
    t(
      "The smallest tile vanishes every 96 moves.",
      "每 96 步消去最小的一颗星。",
    ),
  ][i];
const practice = () => t("Practice", "练习模式"),
  ranked = () => t("Play today’s orbit", "今日排位"),
  help = () => t("How to play", "玩法"),
  leaders = () => t("Leaderboard", "排行榜");
const storeKey = (r: Pick<net.Run, "mode" | "owner">) =>
  "om.run." + (r.mode === "practice" ? "practice" : r.owner);
const over = () => !!state && (state.game_over || state.moves >= c.MAX_MOVES);
const goal = () => t("Merge a Black Hole", "合成黑洞");
const txLink = () =>
  tx ? "https://stellar.expert/explorer/testnet/tx/" + tx : "";
function toast(s: string) {
  (modal.open ? modal : document.body).appendChild(out);
  out.textContent = s;
  out.classList.add("show");
  clearTimeout(notice);
  notice = window.setTimeout(() => out.classList.remove("show"), 2600);
}
function dialog(body: string, close = true) {
  document.body.appendChild(out);
  modal.innerHTML = (close ? btn("close", "×", "close") : "") + body;
  if (!modal.open) modal.showModal();
}
function fail(e: unknown) {
  lastError = e instanceof Error ? e.message : "rpc";
  if (!/^[a-z0-9]+$/.test(lastError)) lastError = "rpc";
  if (lastError === "mismatch") debug(true);
  else toast(error(lastError));
}
async function task(
  fn: () => Promise<void>,
  msg = t("Checking testnet…", "正在查询测试网…"),
) {
  if (busy) return;
  busy = true;
  document.body.classList.add("busy");
  el("#progress").textContent = msg;
  try {
    await fn();
  } catch (e) {
    fail(e);
  } finally {
    busy = false;
    document.body.classList.remove("busy");
  }
}
const medals = () => t("My Badges", "我的徽章");
let holdings: net.Badge[] = [],
  offset = 0,
  holder = "",
  publicBadge = false;
let earnedId: number | null | undefined;
let lookupDone = false;
const iconsByDay = new Map<string, number>();
function medal(player: string) {
  const id = iconsByDay.get(day + "." + player);
  return id === undefined
    ? ""
    : `<a class="medal" href="?badge=${id}" target="_blank" rel="noopener" title="${t("Earned badge", "获得徽章")} #${id}" aria-label="${t("Earned badge", "获得徽章")} #${id}">✦</a>`;
}
function gallery() {
  const title = t("Black Hole Survivor", "黑洞幸存者");
  const empty = net.mock
    ? t("Simulation only", "仅限模拟")
    : !net.enabled
      ? error("offline")
      : offset
        ? t("End of collection", "没有更多徽章")
        : t("No badges in this wallet yet.", "这个钱包暂未持有徽章。");
  return `<section class="panel gallery"><label>OMBH · STELLAR TESTNET</label><h2>${publicBadge ? title : medals()}</h2>
 <small>${holder ? t("Current owner", "当前持有人") + " · " + esc(short(holder)) : ""}</small>
 ${
   holdings
     .map(
       ([
         id,
         m,
       ]) => `<article class="token"><i aria-hidden="true"></i><div><b>${title} #${id}</b>
 <small>${new Date(m.day * 86400000).toISOString().slice(0, 10)} UTC · ${mode(m.modifier)}</small>
 <strong>${m.final_score} ${t("points", "分")} · ${m.moves} ${t("moves", "步")}</strong>
 <small>${t("Earned by", "获得者")} ${esc(short(m.player))} · ≥${m.min_tile}</small></div></article>`,
     )
     .join("") || `<p>${empty}</p>`
 }
 <p>${t("Reach 512 in a verified ranked run. One badge per player per UTC day. Transfers change ownership, not the original achievement.", "排位合出 512 并通过合约验证，每个玩家每个 UTC 日限领一枚。转让会改变持有人，原始成绩仍归获得者。")}</p>
 <small>${t("Verified gameplay can include bots.", "合约验证对局，机器人也能获得徽章。")}</small>
 <a target="_blank" rel="noopener" href="https://stellar.expert/explorer/testnet/contract/${net.badgeId}">${t("Badge contract", "徽章合约")} ↗</a>
 <div class="actions">${offset ? btn("previous", t("Previous", "上一页"), "pill") : ""}${holdings.length === 10 ? btn("nextBadges", t("Next", "下一页"), "pill") : ""}
 ${publicBadge ? btn("myCollection", medals(), "pill") : net.enabled && !net.mock ? btn("exampleBadge", t("View badge #0", "查看徽章 #0"), "pill") : ""}</div>
 ${btn("back", "← " + t("Home", "首页"), "secondary")}</section>`;
}
async function showBadges(page = 0, id?: number) {
  modal.close();
  if (id !== undefined) {
    const { record, owner } = await net.inspectBadge(id);
    holder = owner;
    holdings = [[id, record]];
  } else {
    holdings = net.enabled ? await net.collection(page) : [];
    holder = net.mock ? "" : net.address;
  }
  offset = page;
  publicBadge = id !== undefined;
  go("badges");
}
function top() {
  return `<header>${btn("home", '<i class="logo"></i>ORBIT <em>MERGE</em>', "wordmark")}<nav>
 ${btn("leader", leaders(), "navlink") + btn("badges", medals(), "navlink") + btn("help", help(), "navlink") + btn("lang", zh ? "EN" : "中文", "pill") + btn("menu", "☰", "menu")}</nav></header>`;
}
function render() {
  document.documentElement.lang = zh ? "zh-CN" : "en";
  document.body.dataset.view = view;
  app.innerHTML =
    top() +
    '<div id="progress" role="status"></div><main></main>' +
    `<footer><span><b class="dot"></b>${net.mock ? t("LOCAL SIMULATION", "本地模拟") : net.enabled ? "STELLAR TESTNET" : t("OFFLINE READY", "可离线游玩")}</span><span>${t("Testnet demo, no real value", "测试网演示，无真实价值")}</span>${btn("sound", sound ? t("Sound on", "音效开") : t("Sound off", "音效关"), "pill")}${btn("about", t("About", "关于"))}</footer>`;
  el("main").innerHTML =
    view === "badges"
      ? gallery()
      : view === "home"
        ? home()
        : view === "result"
          ? summary()
          : view === "leader"
            ? leader()
            : game();
  paint();
}
function go(v: string) {
  clearTimeout(timer);
  playing = false;
  modal.close();
  view = v;
  render();
  scrollTo(0, 0);
}
function walletControls() {
  if (net.mock) return "";
  return `<div class="testwallet"><div><b>${esc(short(net.address))}</b> ${t("Testnet wallet · Never send real funds", "测试网钱包，不要转真钱")}</div>
 ${net.address ? btn("copyAddress", t("Copy address", "复制地址"), "pill") : ""}
 ${net.external ? "" : btn("resetWallet", t("Reset wallet", "重置钱包"), "pill")}
 ${btn("provider", net.external ? t("Use built-in wallet", "使用内置钱包") : "Varial (Freighter) ↗", "pill")}
 </div>`;
}
function home() {
  const saved = !!localStorage.getItem("om.run.practice");
  return `<section class="hero">
 <div class="intro"><div class="kicker"><b></b>${t("DAILY COSMIC PUZZLE", "每日星际合成挑战")}</div>
 <h1>ORBIT<br><span>MERGE</span></h1>
 <p>${t("Slide the stars. Merge a <strong>512 Black Hole</strong>.<br>Bank your score before the board collapses.", "滑动合并星体，挑战 <strong>512 黑洞</strong>。<br>在棋盘堵死前收分，保住全部得分。")}</p>
 <div class="actions">${big("practice", saved ? t("Resume practice", "继续练习") : practice())}${btn("rank", ranked() + " <small>◇</small>", "secondary", !net.enabled)}</div>
 <div class="note">${net.enabled ? (net.mock ? t("Simulation only", "仅限模拟") : net.external ? "Varial (Freighter)" : t("Built-in wallet", "内置钱包")) + " · " + left + t(" attempts left", " 次机会") : t("Reconnect and reload for ranked play.", "联网后刷新可玩排位，练习无需联网。")}</div>${btn("featured", "▷ " + t("Watch a verified run", "观看已验证对局"), "secondary", !net.enabled)}${net.address ? btn("myStats", t("My profile", "我的档案"), "pill", !net.enabled) : ""}${walletControls()}</div>
 <div class="horizon">
 <article>${icon(mods[0])}<div><label>${t("TODAY", "今天")} · UTC</label><h3>${mode(mods[0])}</h3><small>${desc(mods[0])}</small></div></article>
 <article>${icon(mods[1])}<div><label>${t("TOMORROW", "明天")}</label><h3>${mode(mods[1])}</h3><small>${desc(mods[1])}</small></div></article>
 <article><div><label>${t("TOP 3 TODAY", "今日前三")}</label>${
   rows.length && day === today
     ? rows
         .slice(0, 3)
         .map(
           (r, i) =>
             `<div>${i + 1} · ${short(r.player)}${medal(r.player)}　${r.final_score}</div>`,
         )
         .join("")
     : `<h3>${net.enabled ? (connected ? t("No scores yet", "暂无分数") : t("Unavailable", "暂不可用")) : t("Offline", "已离线")}</h3>`
 }</div>${btn("top", "↗", "pill")}</article>
 </div></section>`;
}
function settings() {
  selected = mods[0];
  dialog(`<label>${t("OFFLINE · NOT RANKED", "离线 · 不计排名")}</label><h2>${practice()}</h2><div class="options">${icons.map((_, i) => `<button id="mod${i}" class="${selected === i ? "chosen" : ""}">${icon(i)}<b>${mode(i)}</b></button>`).join("")}</div>
 <p id="desc">${desc(selected)}</p><label for="seed">${t("RUN SEED · OPTIONAL", "对局种子 · 可选")}</label>
 <input id="seed" maxlength="20" inputmode="numeric" placeholder="${t("Random", "随机")}">${big("begin", t("Start practice", "开始练习"))}`);
}
function guide(i: number) {
  step = i;
  const slides = [
    [
      t("Slide to merge", "滑动合成"),
      t(
        "Use arrow keys, WASD or swipe. Equal stars merge once per move.",
        "方向键、WASD 或滑动都能移动。相同星体每步只能合并一次。",
      ),
    ],
    [
      goal(),
      t(
        "Reach 512 for a 500-point bonus. Bank after any move. A jammed board halves your score.",
        "合成 512 奖励 500 分。移动后可随时收分，棋盘堵死则得分减半。",
      ),
    ],
    [
      t("Practice or rank", "练习与排位"),
      t(
        "Practice allows undo. Ranked seeds come from the chain at start. A smart contract checks every move.",
        "练习可以撤销。排位开始时由链上生成专属种子，合约会逐步验证。",
      ),
    ],
  ];
  dialog(
    `<label>0${i + 1} / 03</label><div class="sample">${orb([2, 9, 6][i])}</div><h2>${slides[i][0]}</h2><p>${slides[i][1]}</p>${big("next", i === 2 ? t("Let’s play", "开始玩") : t("Next", "下一步"))}${btn("skip", t("Skip guide", "跳过引导"), "text")}`,
    false,
  );
}
function info(about = false) {
  dialog(`<h2>${about ? t("About Orbit Merge", "关于 Orbit Merge") : help()}</h2>
 ${about ? "" : `<p>${t("Slide all tiles with arrows, WASD or a swipe. Two equals become one. Earn their combined value and +500 the first time you make 512.", "方向键、WASD 或滑动可移动所有星体。相同星体合并，得分为合并后的数值，首次合成 512 再加 500。")}</p><p>${t("Bank before you run out of moves. Collapse halves everything. The limit is 2,048 moves.", "无路可走时总分减半，记得及时收分。每局上限 2,048 步。")}</p>${icons.map((_, i) => `<p><strong>${mode(i)}</strong> · ${desc(i)}</p>`).join("")}`}
 <p>${t("The daily rule follows UTC. Ranked play allows five starts a day and two hours per run. Practice stays on this device.", "每日规则按 UTC 更新。排位每天五次，每局限时两小时。练习保存在本机。")}</p>
 <p>${t("A Soroban replay checks moves. Seeds are visible after start, so software can solve runs too. The largest 2,048-move testnet replay sample used 19.10% of the CPU budget.", "Soroban 合约通过回放验证走法。开局后种子可见，程序也能解题。测试网模拟回放 2,048 步，样本最高占单笔 CPU 上限的 19.10%。")}</p>
 ${net.external && net.address ? `<p>${short(net.address)} · ${t("Testnet only. Never send real funds.", "仅限测试网，切勿发送真实资产。")}</p>${btn("forget", t("Disconnect", "断开钱包"))}` : ""}
 ${btn("tutorial", t("Open guide", "查看引导"), "secondary")}`);
}
function orb(e: number) {
  return `<i class="orb e${Math.min(12, e)}"><i></i></i>`;
}
function cells(s: State) {
  return s.board
    .map(
      (e, i) =>
        `<div class="cell" data-index="${i}">${e ? `<div class="tile e${Math.min(e, 12)}">${orb(e)}<b>${1 << e}</b><span>${tile(e)}</span></div>` : ""}</div>`,
    )
    .join("");
}
function stats(s: State) {
  return [
    [t("Score", "分数"), s.score],
    [t("Moves", "步数"), s.moves],
    [t("Best tile", "最高星体"), s.max_tile],
  ]
    .map(([k, v]) => `<div><label>${k}</label><b>${v}</b></div>`)
    .join("");
}
const challengeLabel = () =>
  t(
    "Practice challenge · score is self-reported",
    "练习挑战 · 分数由发起人自报",
  );
function challenge() {
  const q = net.flags,
    seed = q.get("seed") ?? "",
    mod = q.get("mod") ?? "",
    score = q.get("challenge") ?? "";
  if (
    ["seed", "mod", "challenge"].some((k) => q.getAll(k).length !== 1) ||
    !/^\d{1,20}$/.test(seed) ||
    BigInt(seed) > 0xffffffffffffffffn ||
    !/^[0-3]$/.test(mod) ||
    !/^\d{1,10}$/.test(score) ||
    Number(score) > 4294967295
  )
    return dialog("<p>" + t("Invalid challenge link", "挑战链接无效") + "</p>");
  if (localStorage.getItem("om.run.practice"))
    return dialog(
      "<p>" +
        t(
          "Finish the saved practice first. Resume now or close to keep it.",
          "请先完成已有练习。现在继续或关闭保留进度。",
        ) +
        "</p>" +
        btn("practice", t("Resume practice", "继续练习")),
    );
  create(seed, Number(mod), Number(score));
}
function game() {
  const s = state!,
    r = run!,
    m = r.modifier,
    isReplay = view === "replay",
    end = over();
  const period = [0, 0, c.SOLAR_WIND_PERIOD, c.SUPERNOVA_PERIOD][m];
  const remaining = period ? period - (s.moves % period) : 0;
  return `<section class="play"><div class="bar">${btn("back", "← " + (isReplay ? leaders() : t("Home", "首页")))}<label>${isReplay ? t("Replay", "回放") : r.mode === "practice" ? t("Practice · Unranked", "练习 · 不计排名") : net.mock ? t("Ranked · Mock", "排位 · 模拟") : t("Ranked", "排位")}</label><div>${btn("debug", "⌘", "mini") + btn("guide", "?", "mini")}</div></div>
 <div class="stats">${stats(s)}</div>
 <div class="board">${cells(s)}</div>
 <aside>${r.target === undefined ? "" : `<p class="target">${challengeLabel()} · ${t("Target", "目标")} <b>${r.target}</b></p>`}<div class="weather">${icon(m)}<div><strong>${mode(m)}</strong><small>${period ? (zh ? "还有 " + remaining + " 步触发" : "Next event in " + remaining + " moves") : desc(m)}</small></div></div>
 <div class="mission">${orb(9)}<div><label>${s.max_tile >= 512 ? t("GOAL REACHED", "目标达成") : t("GOAL", "目标")}</label><strong>${goal()} · 512</strong></div></div>
 ${
   isReplay
     ? `<p>${s.moves} / ${path.length}</p>${big("watch", playing ? t("Pause", "暂停") : s.moves === path.length ? t("Restart", "从头播放") : t("Play", "播放"))}${btn("speed", speed + "×", "secondary")}${btn("proof", t("Verification details ↓", "查看验证详情 ↓"), "pill")}`
     : end
       ? `<h3>${s.game_over ? t("Collapsed · score halved", "棋盘已堵死，得分减半") : t("Move limit reached", "已达步数上限")}</h3>${big("finish", t("See result", "查看结果"))}`
       : `<div class="bank">${big("bank", t("Bank score now", "现在收分"), !s.moves)}
 <small>${t("Bank", "收分")} <b>${s.score}</b>　${t("Collapse halves it", "堵死减半")} <b>${Math.floor(s.score / 2)}</b></small></div>
 <div class="controls">${[3, 0, 2, 1].map((d) => btn("move" + d, ["↑", "→", "↓", "←"][d], "arrow")).join("")}${r.mode === "practice" ? btn("undo", "↶ " + t("Undo", "撤销"), "", !s.moves) : ""}</div><small class="hint">${t("Arrows, WASD or swipe to slide", "方向键、WASD 或滑动操作")}</small>`
 }
 </aside></section>${isReplay ? panel() : ""}`;
}
function save(r: net.Run) {
  const key = storeKey(r);
  if ((localStorage.getItem(key) || "") !== loaded) throw Error("save");
  const value = JSON.stringify(r);
  localStorage.setItem(key, value);
  loaded = value;
}
function restore(r: net.Run) {
  run = r;
  net.clearPreview();
  tx = "";
  lastError = "";
  state = r.path.reduce(
    (s, d) => apply_move(s, d),
    initial_board(BigInt(r.seed), r.modifier),
  );
  go("play");
  if (r.mode === "practice" && !localStorage.getItem("om.guide")) {
    localStorage.setItem("om.guide", "1");
    guide(0);
  }
}
function create(seed: string, m: number, target?: number) {
  if (
    !/^\d{1,20}$/.test(seed) ||
    BigInt(seed) > 0xffffffffffffffffn ||
    ![0, 1, 2, 3].includes(m)
  )
    throw Error("12");
  const r: net.Run = {
    mode: "practice",
    target,
    owner: "",
    seed,
    modifier: m,
    path: [],
    day: today,
    start_ts: net.now(),
  };
  loaded = "";
  save(r);
  restore(r);
}
let pending: net.Run;
async function begin(rank: boolean, query = false) {
  let a: net.Active | undefined;
  if (rank) {
    await net.connect();
    a = await net.active();
  }
  const owner = rank ? net.address : "",
    mode = rank ? "ranked" : "practice";
  loaded = localStorage.getItem(storeKey({ mode, owner })) || "";
  if (loaded || a) {
    pending = loaded ? JSON.parse(loaded) : { ...a, mode, owner, path: [] };
    const conflict =
      rank &&
      (!a || a.seed !== pending.seed || a.start_ts !== pending.start_ts);
    dialog(`<label>${rank ? ranked() : practice()}</label><h2>${t("Unfinished run", "有未完成的对局")}</h2><p>${pending.path.length} ${t("moves", "步")} · ${modeName(pending.modifier)}</p><p>${conflict ? t("The chain run has changed. Discard the local copy to refresh.", "链上对局有变，请放弃本机旧存档后刷新。") : t("Resume or abandon? Abandoning loses these moves.", "继续还是放弃？放弃将清除本局进度。")}</p>
 ${big("resume", t("Resume", "继续"), conflict)}${btn(conflict ? "discard" : "abandon", t("Abandon", "放弃本局"), "text")}`);
    return;
  }
  if (rank) {
    left = c.MAX_ATTEMPTS_PER_DAY - (await net.attempts(today));
    if (!left) throw Error("9");
    const r: net.Run = { ...(await net.start()), mode, owner, path: [] };
    save(r);
    left--;
    restore(r);
  } else if (query)
    create(
      net.flags.get("seed") || net.randomSeed(),
      Number(net.flags.get("mod") ?? mods[0]),
    );
  else settings();
}
const modeName = mode;
function discard(r: net.Run) {
  const key = storeKey(r);
  if ((localStorage.getItem(key) || "") !== loaded) throw Error("save");
  localStorage.removeItem(key);
  loaded = "";
}
function move(d: number) {
  if (view !== "play" || busy || modal.open) return;
  if (over()) {
    toast(error("2"));
    return;
  }
  const s = state!,
    r = run!,
    trace: Trace = [];
  try {
    const next = apply_move(s, d, trace);
    const copy = { ...r, path: [...r.path, d] };
    save(copy);
    run = copy;
    state = next;
    cue(next.score > s.score);
    const old = el(".board");
    const step =
      old.children[1].getBoundingClientRect().left -
      old.children[0].getBoundingClientRect().left;
    old.querySelector(".ghost")?.remove();
    const ghost = old.cloneNode(true) as HTMLElement;
    ghost.classList.add("ghost");
    out.classList.remove("show");
    el("main").innerHTML = game();
    const board = el(".board");
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      board.appendChild(ghost);
      for (const item of trace) {
        const { from, to } = item;
        const node = ghost.children[from].firstElementChild!;
        const dx = ((to % 4) - (from % 4)) * step,
          dy = ((to >> 2) - (from >> 2)) * step;
        node.animate(
          [
            { transform: "none" },
            { transform: "translate(" + dx + "px," + dy + "px)" },
          ],
          { duration: 92, easing: "ease-out", fill: "forwards" },
        );
      }
      setTimeout(() => ghost.remove(), 94);
      for (let i = 0; i < 16; i++) {
        const node = board.children[i].firstElementChild;
        const merge = trace.some((a) => a.to === i && a.merge);
        if (node)
          node.animate(
            [
              {
                transform:
                  "scale(" +
                  (merge ? 1.2 : trace.some((a) => a.to === i) ? 1 : 0.28) +
                  ")",
              },
              { transform: "scale(1)" },
            ],
            { delay: 90, duration: 135, easing: "ease-out", fill: "backwards" },
          );
      }
    }
    if (s.max_tile < 512 && next.max_tile >= 512) {
      board.classList.add("flash");
      toast(t("BLACK HOLE  +500", "黑洞诞生  +500"));
    }
    if (next.game_over)
      toast(t("Collapsed. This run is over.", "棋盘堵死，本局结束。"));
  } catch (e) {
    if ((e as Error).message === "1")
      el(".board").animate(
        [0, -5, 5, -3, 0].map((x) => ({
          transform: "translateX(" + x + "px)",
        })),
        180,
      );
    fail(e);
  }
}
let latest = false,
  shareReplay = "";
const dateOf = (n: number) => new Date(n * 86400000).toISOString().slice(0, 10);
const latestLabel = () =>
  t("Latest verified board", "最近有成绩的已验证榜单") + " · " + dateOf(day);
async function recent() {
  await refresh(today);
  if (!net.enabled || rows.length) return;
  for (let i = 1; i <= Math.min(30, today); i += 3) {
    const days = [i, i + 1, i + 2]
      .filter((n) => n <= Math.min(30, today))
      .map((n) => today - n);
    const batch = await Promise.all(days.map((n) => net.board(n)));
    const hit = batch.findIndex((list) => list.length);
    if (hit >= 0) {
      await refresh(days[hit], batch[hit]);
      latest = true;
      return;
    }
  }
}
const missing = () =>
  dialog(
    "<p>" +
      t(
        "Replay unavailable. It may have left the top ten or expired.",
        "回放不可用，可能已掉出前十或过期。",
      ) +
      "</p>",
  );
async function openReplay(entry?: net.Entry) {
  if (!entry) return missing();
  const rec = await net.recording(day, entry.player);
  if (!rec) return missing();
  path = unpack(rec.move_count, rec.packed);
  run = {
    seed: String(rec.seed),
    modifier: rec.modifier,
    mode: "ranked",
    owner: entry.player,
    path,
    day,
    start_ts: 0,
  };
  tx = "";
  net.clearPreview();
  state = initial_board(BigInt(rec.seed), rec.modifier);
  await audit(run, entry);
  go("replay");
}
async function linked() {
  const q = net.flags,
    d = q.get("replay") ?? "",
    player = q.get("player") ?? "";
  if (
    q.getAll("player").length !== 1 ||
    q.getAll("replay").length !== 1 ||
    !/^(0|[1-9]\d{0,9})$/.test(d) ||
    Number(d) > 4294967295 ||
    !/^G[A-Z2-7]{55}$/.test(player) ||
    !(await import("./chain/stellar.ts")).validPlayer(player)
  )
    return dialog("<p>" + t("Invalid replay link", "回放链接无效") + "</p>");
  if (!net.enabled) return toast(error("offline"));
  await refresh(Number(d));
  await openReplay(rows.find((x) => x.player === player));
}
function shareUrl(params: Record<string, string>) {
  const u = new URL(
    location.protocol === "file:" ||
      location.hostname === "localhost" ||
      location.hostname === "127.0.0.1"
      ? "https://mumuap.github.io/orbit-merge/"
      : location.href,
  );
  u.hash = "";
  u.search = new URLSearchParams(params).toString();
  return u.href;
}
async function refresh(target = today, provided?: net.Entry[]) {
  latest = false;
  day = target;
  rows = [];
  connected = false;
  if (net.enabled) {
    const list = provided ?? (await net.board(target));
    await Promise.all(
      list
        .filter((x) => x.bh)
        .map(async (x) => {
          const key = target + "." + x.player;
          if (iconsByDay.has(key)) return;
          const id = await net.earned(x.player, target);
          if (id != null) iconsByDay.set(key, id);
        }),
    );
    if (day === target) {
      rows = list;
      connected = true;
    }
    left =
      c.MAX_ATTEMPTS_PER_DAY -
      (await net.attempts(today).catch(() => c.MAX_ATTEMPTS_PER_DAY - left));
  }
}
async function finish() {
  const r = run!;
  await rollover();
  if (!r.path.length) throw Error("4");
  if (localStorage.getItem(storeKey(r)) !== loaded) throw Error("save");
  if (r.mode === "ranked") tx = await net.verify(r, result(state!), true);
  discard(r);
  earnedId = undefined;
  lookupDone = false;
  shareReplay = "";
  rows = [];
  connected = false;
  go("result");
  if (tx && result(state!).bh_reached) {
    earnedId = await net.earned(r.owner, r.day);
    lookupDone = true;
    if (earnedId != null) iconsByDay.set(r.day + "." + r.owner, earnedId);
    render();
  }
  if (net.enabled) {
    await refresh();
    if (
      tx &&
      r.day === today &&
      rows.some(
        (x) =>
          x.player === r.owner && x.final_score === result(state!).final_score,
      )
    ) {
      const rec = await net.recording(r.day, r.owner).catch(() => undefined);
      if (
        rec &&
        String(rec.seed) === r.seed &&
        rec.modifier === r.modifier &&
        rec.move_count === r.path.length &&
        String(unpack(rec.move_count, rec.packed)) === String(r.path)
      )
        shareReplay = shareUrl({ replay: String(r.day), player: r.owner });
    }
    render();
  }
}
function summary() {
  const s = state!,
    r = run!,
    res = result(s),
    rank = r.mode === "ranked";
  const id =
    rank && day === r.day
      ? rows.findIndex(
          (x) => x.player === r.owner && x.final_score === res.final_score,
        )
      : -1;
  return `<section class="panel result"><label>${rank ? (net.mock ? t("LOCAL SIMULATION", "本地模拟") : t("Ranked", "排位")) : t("Practice · Unranked", "练习 · 不计排名")}</label>
 <h2>${s.game_over ? t("Orbit collapsed", "轨道坍缩") : t("Score banked", "收分成功")}</h2>
 <div class="results"><div><label>${t("Your score", "本局得分")}</label><strong>${res.final_score}</strong><small>${s.game_over ? s.score + t(" raw · halved", " 原始分 · 已减半") : t("Full score", "全额保留")}</small></div>
 <div><label>${t("Today’s best", "今日最高")}</label><strong>${connected ? (rows[0]?.final_score ?? t("First?", "虚位以待")) : "—"}</strong><small>${connected ? leaders() : t("Offline", "离线")}</small></div>
 <div><label>${t("Black hole badge", "黑洞徽章")}</label><strong>${earnedId != null ? "#" + earnedId : res.bh_reached ? "✓" : "512"}</strong><small>${res.bh_reached ? (!rank || net.mock ? t("Ranked only", "仅排位可领") : earnedId != null ? t("Earned for this UTC day", "本日已获得") : !lookupDone ? t("Checking…", "查询中…") : earnedId === null ? t("Score saved · no mint", "已记分，未铸造") : t("Check My Badges", "请查看我的徽章")) : t("Reach 512", "目标 512")}</small></div></div>
 <p>${mode(r.modifier)} · ${s.moves} ${t("moves", "步")} · ${t("Best tile", "最高")} ${s.max_tile} ${id < 0 ? "" : " · #" + (id + 1)}</p>
 ${rank ? "" : `<p>${challengeLabel()} ${r.target === undefined ? "" : t("Target", "目标") + " " + r.target}</p>${btn("challenge", t("Copy challenge link", "复制挑战链接"), "pill")}`}
 ${tx ? `<a href="${txLink()}" target="_blank" rel="noopener">${tx}</a>` : ""}
 ${rank && !left ? error("9") : ""}${big("again", t("Play again", "再来一局"), rank && !left)}
 <div class="actions">${btn("share", t("Share", "复制战绩")) + btn("debug", t("Run log", "对局记录")) + (!rank ? btn("verify", t("Verify on-chain", "链上验证"), "secondary", !net.enabled) : "")}</div>
 ${!net.enabled ? `<small>${error("offline")}</small>` : ""}</section>`;
}
async function showProfile(player: string) {
  const [s, bits] = await net.profile(player);
  const fields = [
    [t("Runs", "局数"), s.runs],
    [t("Best score", "最高分"), s.best_score],
    [t("Best tile", "最高方块"), s.best_tile],
    [t("Days played", "游玩天数"), s.days_played],
    [
      t("Current streak", "当前连续天数"),
      streak(s.last_day, s.streak, net.today()),
    ],
    [t("Longest streak", "最长连续天数"), s.longest],
    [t("Black holes", "黑洞次数"), s.black_holes],
  ];
  const labels = [
    t("First run", "首局"),
    t("Tile 256", "达到 256"),
    t("Black hole", "达成黑洞"),
    t("3-day streak", "连续 3 天"),
  ];
  dialog(
    `<section id="profile"><label>${net.mock ? t("Local simulation · synthetic data", "本地模拟 · 合成数据") : "Stellar Testnet"}</label><h2>${esc(short(player))}</h2>${fields.map(([k, v]) => `<div>${k}<b>${v}</b></div>`).join("")}<h3>${t("Milestones", "里程碑")}</h3>${milestones(
      bits,
    )
      .map((ok, i) => `<span>${ok ? "✓" : "○"} ${labels[i]}</span>`)
      .join(" ")}</section>`,
  );
}
function leader() {
  return `<section class="panel"><label>UTC · TOP 10</label><h2>${latest ? latestLabel() : leaders()}</h2><input type="date" id="day" value="${new Date(day * 86400000).toISOString().slice(0, 10)}">
 ${rows.length ? rows.map((x, i) => `<article><b>#${i + 1}</b> ${btn("who" + i, esc(short(x.player)), "who")} ${medal(x.player)}<strong>${x.final_score}</strong>${btn("replay" + i, t("Replay", "回放"))}</article>`).join("") : `<p>${net.enabled ? (connected ? t("No scores yet.", "暂无成绩。") : error("rpc")) : error("offline")}</p>`}
 ${btn("back", "← " + t("Home", "首页"), "secondary")}</section>`;
}
function tick() {
  if (!playing || view !== "replay") return;
  if (state!.moves < path.length)
    state = apply_move(state!, path[state!.moves]);
  playing = state!.moves < path.length;
  el("main").innerHTML = game();
  if (playing) timer = window.setTimeout(tick, 1000 / speed);
}
function log() {
  return JSON.stringify(
    {
      network: net.mock ? "mock" : "testnet",
      rpc: net.endpoint,
      status: net.status,
      contractId: net.contractId,
      seed: run?.seed,
      day: run?.day,
      modifier: run?.modifier,
      moves: run?.path,
      packed:
        run &&
        Array.from(pack(run.path), (x) => x.toString(16).padStart(2, "0")).join(
          "",
        ),
      local: state && result(state),
      chain: net.simulated ?? null,
      lastError,
      tx,
    },
    null,
    2,
  );
}
function debug(red = false) {
  dialog(
    `<h2 class="${red ? "danger" : ""}">${red ? error("mismatch") : t("Run log", "对局记录")}</h2><pre>${esc(log())}</pre>${big("copy", t("Copy run log", "复制对局记录"))}`,
  );
}
async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast(t("Copied", "已复制"));
  } catch {
    dialog(`<textarea readonly>${esc(text)}</textarea>`);
    document.querySelector("textarea")!.select();
  }
}
async function rollover() {
  if (today === net.today()) return;
  today = net.today();
  mods = await Promise.all(
    [today, today + 1].map(async (x) => Number((await daySeed(x)) % 4n)),
  );
  left = c.MAX_ATTEMPTS_PER_DAY;
  if (view === "home" && !modal.open) {
    render();
    if (net.enabled)
      await task(async () => {
        await refresh();
        render();
      });
  }
}
setInterval(() => {
  if (!busy && !modal.open && view === "home") void rollover().catch(fail);
}, 30000);
async function init() {
  try {
    await net.initWallet();
  } catch (e) {
    fail(e);
  }

  today = net.today();
  day = today;
  mods = await Promise.all(
    [today, today + 1].map(async (x) => Number((await daySeed(x)) % 4n)),
  );
  render();
  if (net.flags.has("replay") || net.flags.has("player")) return task(linked);
  if (net.flags.has("challenge")) return challenge();
  const token = net.flags.get("badge");
  if (
    net.enabled &&
    token !== null &&
    /^\d{1,10}$/.test(token) &&
    Number(token) <= 4294967295
  ) {
    await task(() => showBadges(0, Number(token)));
    return;
  }
  if (net.flags.has("seed") || net.flags.has("mod")) await begin(false, true);
  if (net.enabled)
    await task(async () => {
      await refresh();
      render();
    });
}
document.addEventListener("click", async (e) => {
  const id = (e.target as HTMLElement).closest("button")?.id;
  if (!id || busy) return;
  try {
    if (id === "close" || id === "skip") modal.close();
    if (id === "sound") {
      toggleSound();
      render();
    }
    if (id === "lang") {
      toggle();
      render();
    }
    if (["badges", "mobileBadges", "myCollection"].includes(id))
      await task(() => showBadges());
    if (id === "exampleBadge") await task(() => showBadges(0, 0));
    if (id === "previous" || id === "nextBadges")
      await task(() => showBadges(offset + (id === "previous" ? -10 : 10)));
    if (id === "menu")
      dialog(
        btn("help", help(), "secondary") +
          btn("leader", leaders(), "secondary") +
          btn("mobileBadges", medals(), "secondary") +
          btn("about", t("About", "关于"), "secondary"),
      );
    if (id === "guide" || id === "tutorial") guide(0);
    if (id === "next") {
      if (step === 2) modal.close();
      else guide(step + 1);
    }
    if (id === "help" || id === "about") info(id === "about");
    if (id === "debug") debug();
    if (id === "myStats" || id.startsWith("who"))
      await task(() =>
        showProfile(
          id === "myStats" ? net.address : rows[Number(id.slice(3))].player,
        ),
      );
    if (id === "copy") await copy(log());
    if (id === "copyAddress") {
      try {
        await navigator.clipboard.writeText(net.address);
        toast(t("Copied", "已复制"));
      } catch {
        toast(t("Clipboard unavailable", "无法访问剪贴板"));
      }
    }
    if (id === "provider") {
      localStorage.setItem("om.provider", net.external ? "local" : "freighter");
      location.reload();
    }
    if (
      id === "resetWallet" &&
      confirm(
        t(
          "Replace the built-in wallet? Access to this address and unfinished ranked runs will be lost permanently.",
          "确定重置内置钱包？旧地址和未完成的排位对局将无法找回。",
        ),
      )
    ) {
      await net.initWallet(true);
      location.reload();
    }
    if (
      id === "forget" &&
      confirm(
        t(
          "Disconnect wallet? Saved runs stay on this device.",
          "断开钱包？存档将保留。",
        ),
      )
    ) {
      localStorage.removeItem("om.public");
      location.reload();
    }
    if (id === "home" || (id === "back" && view !== "replay")) {
      await rollover();
      go("home");
      if (net.enabled)
        await task(async () => {
          await refresh();
          render();
        });
    }
    if (
      id === "leader" ||
      id === "top" ||
      (id === "back" && view === "replay")
    ) {
      const target = id === "back" ? day : today;
      go("leader");
      await task(async () => {
        if (id === "back") await refresh(target);
        else await recent();
        render();
      });
    }
    if (id === "practice" || (id === "again" && run?.mode === "practice"))
      await begin(false);
    if (id === "rank" || (id === "again" && run?.mode === "ranked"))
      await task(
        () => begin(true),
        t("Asking the chain for your run seed…", "正在向合约请求对局种子…"),
      );
    if (id.startsWith("mod")) {
      selected = Number(id.at(-1));
      el(".chosen").classList.remove("chosen");
      el("#" + id).classList.add("chosen");
      el("#desc").textContent = desc(selected);
    }
    if (id === "begin")
      create(
        (el("#seed") as HTMLInputElement).value.trim() || net.randomSeed(),
        selected,
      );
    if (id === "resume") {
      if ((localStorage.getItem(storeKey(pending)) || "") !== loaded)
        throw Error("save");
      if (!loaded) save(pending);
      restore(pending);
    }
    if (id === "abandon" || id === "discard") {
      await task(async () => {
        if (pending.mode === "ranked" && id === "abandon") await net.abandon();
        discard(pending);
        modal.close();
        render();
        if (pending.mode === "practice") settings();
      });
    }
    if (id.startsWith("move")) move(Number(id.at(-1)));
    if (
      id === "undo" &&
      run?.mode === "practice" &&
      !over() &&
      run.path.length
    ) {
      const r = { ...run, path: run.path.slice(0, -1) };
      save(r);
      restore(r);
    }
    if ((id === "bank" || id === "finish") && view === "play")
      await task(finish, t("Checking every move…", "正在核对每一步…"));
    if (id === "challenge" && view === "result" && run?.mode === "practice")
      await copy(
        shareUrl({
          seed: run.seed,
          mod: String(run.modifier),
          challenge: String(result(state!).final_score),
        }),
      );
    if (id === "share")
      await copy(
        `Orbit Merge · ${mode(run!.modifier)} · ${result(state!).final_score} ${t("points", "分")} · ${t("Best tile", "最高")} ${state!.max_tile} · ${txLink() || (net.mock ? t("Simulation", "模拟") : practice())}${shareReplay ? " · " + shareReplay : ""}`,
      );
    if (id === "verify")
      await task(async () => {
        await net.verify(run!, result(state!), false);
        toast(
          net.mock
            ? t("Local match", "本地一致")
            : t("Simulation matched", "链上模拟结果一致"),
        );
      });
    if (id === "featured")
      await task(async () => {
        await recent();
        render();
        await openReplay(rows[0]);
      });
    if (id.startsWith("replay"))
      await task(() => openReplay(rows[Number(id.slice(6))]));
    if (view === "replay" && ["audit", "badBytes", "changeMove"].includes(id))
      await task(async () => {
        if (id === "audit")
          await audit(
            run!,
            rows.find((x) => x.player === run!.owner)!,
          );
        else await tamper(run!, id === "badBytes");
        render();
      });
    if (id === "proof") el(".audit").scrollIntoView({ block: "center" });
    if (id === "speed") {
      speed = speed === 8 ? 1 : speed * 2;
      render();
    }
    if (id === "watch") {
      if (state!.moves === path.length)
        state = initial_board(BigInt(run!.seed), run!.modifier);
      playing = !playing;
      clearTimeout(timer);
      tick();
      render();
    }
  } catch (e) {
    fail(e);
  }
});
document.addEventListener("change", (e) => {
  const input = e.target as HTMLInputElement;
  if (input.id === "day" && input.valueAsNumber >= 0)
    void task(async () => {
      await refresh(input.valueAsNumber / 86400000);
      render();
    });
});
document.addEventListener("keydown", (e) => {
  if (modal.open || busy || e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key.toLowerCase();
  if (key === "?" || key === "f1") {
    e.preventDefault();
    guide(0);
    return;
  }
  if ((key === "d" && view !== "play") || e.key === "D") {
    debug();
    return;
  }
  if (!["play", "result"].includes(view)) return;
  const d = [
    "arrowup",
    "arrowright",
    "arrowdown",
    "arrowleft",
    "w",
    "d",
    "s",
    "a",
  ].indexOf(key);
  if (d < 0) return;
  e.preventDefault();
  if (view === "result") {
    toast(error("2"));
    return;
  }
  move(d % 4);
});
let touch: number[] = [];
app.addEventListener(
  "touchstart",
  (e) => {
    if ((e.target as Element).closest(".board") && e.touches.length === 1)
      touch = [e.touches[0].clientX, e.touches[0].clientY];
  },
  { passive: true },
);
app.addEventListener(
  "touchmove",
  (e) => {
    if (touch.length) e.preventDefault();
  },
  { passive: false },
);
app.addEventListener("touchcancel", () => (touch = []));
app.addEventListener("touchend", (e) => {
  if (!touch.length) return;
  const x = e.changedTouches[0].clientX - touch[0],
    y = e.changedTouches[0].clientY - touch[1];
  touch = [];
  if (Math.max(Math.abs(x), Math.abs(y)) > 18)
    move(Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : y > 0 ? 2 : 0);
});
init().catch(fail);
