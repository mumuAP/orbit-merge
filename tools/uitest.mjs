import browserDriver from "puppeteer-core";
import { mkdirSync, readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import {
  initial_board,
  apply_move,
  unpack,
  result,
  slide,
} from "../web/engine/index.ts";
if (process.argv.length !== 2) throw Error("Usage: node tools/uitest.mjs");
const dir = resolve("../orbit-merge-out/screens");
mkdirSync(dir, { recursive: true });
const url = pathToFileURL(resolve("docs/index.html")).href;
const executablePath = [
  process.env.CHROME_PATH,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((x) => x && existsSync(x));
const browser = await browserDriver.launch({
  executablePath,
  headless: true,
  pipe: true,
  waitForInitialPage: false,
  timeout: 25000,
  protocolTimeout: 45000,
  args: [
    "--disable-extensions",
    "--disable-component-update",
    "--disable-crash-reporter",
    "--disable-breakpad",
    "--disable-features=Crashpad",
    "--disable-gpu",
    "--in-process-gpu",
    "--single-process",
    "--disable-background-networking",
    "--disable-sync",
    "--no-first-run",
  ],
});
const errors = [];
try {
  console.log(await browser.version());
  const p = await browser.newPage();
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text());
  });
  p.on("request", (r) => {
    if (r.url().startsWith("http")) errors.push("unexpected HTTP");
  });
  p.setDefaultTimeout(25000);
  const desktop = { width: 1366, height: 850 },
    mobile = {
      width: 390,
      height: 844,
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 1,
    };
  const click = async (id) => {
    await p.waitForSelector("#" + id, { visible: true });
    await p.click("#" + id);
  };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const shot = async (name) => {
    await wait(320);
    await p.screenshot({ path: dir + "/" + name + ".png" });
  };
  const open = async (q = "") => {
    await p.goto(url + q, { waitUntil: "domcontentloaded" });
    await p.waitForSelector("header");
  };
  await p.setViewport(desktop);
  await p.setOfflineMode(true);
  await open();

  const text = (q) => p.$eval(q, (e) => e.textContent);
  const wallet = () => text(".testwallet b");
  const first = await wallet();
  assert.match(first, /^G[A-Z2-7]{4}…[A-Z2-7]{4}$/);
  await p.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (value) => {
          if (/^G[A-Z2-7]{55}$/.test(value))
            document.body.dataset.copied =
              value.slice(0, 5) + "…" + value.slice(-4);
        },
      },
    });
  });
  await click("copyAddress");
  assert.equal(await p.evaluate(() => document.body.dataset.copied), first);
  const navigate = async (id) => {
    await Promise.all([
      p.waitForNavigation({ waitUntil: "domcontentloaded" }),
      click(id),
    ]);
    await p.waitForSelector(".testwallet");
  };
  await navigate("provider");
  assert.equal(await p.$("#resetWallet"), null);
  await navigate("provider");
  assert.equal(await wallet(), first);
  p.once("dialog", (d) => d.dismiss());
  await click("resetWallet");
  assert.equal(await wallet(), first);
  p.once("dialog", (d) => d.accept());
  await navigate("resetWallet");
  assert.notEqual(await wallet(), first);
  assert.ok(
    await p.evaluate(() => !/S[A-Z2-7]{55}/.test(document.body.innerText)),
  );
  console.log(
    "short address, copy, provider switch, persistence and confirmed reset passed",
  );
  const moves = async () => Number(await text(".stats div:nth-child(2) b"));
  const key = (d) =>
    p.keyboard.press(["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"][d]);
  const waitFor = (q) => p.waitForSelector(q, { visible: true });
  const read = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem("om.run.practice")));
  const match = async (s) => {
    await wait(125);
    assert.deepEqual(
      await p.$$eval(".board:not(.ghost)>.cell", (a) =>
        a.map((x) => Number(x.querySelector("b")?.textContent || 0)),
      ),
      s.board.map((e) => (e ? 1 << e : 0)),
    );
    assert.equal(await moves(), s.moves);
  };
  if ((await text("#lang")) !== "EN") await click("lang");
  assert.equal(await text("#sound"), "音效关");
  await click("sound");
  await open();
  assert.equal(await text("#sound"), "音效开");
  await click("sound");
  await shot("desktop");
  await click("lang");
  assert.equal(await text("#lang"), "中文");
  await click("practice");
  await click("mod2");
  await p.type("#seed", "77");
  await click("begin");
  await click("next");
  await click("next");
  await click("next");
  let s = initial_board(77n, 2);
  const play = async (d) => {
    s = apply_move(s, d);
    await key(d);
  };
  for (let i = 0; i < 60; i++)
    await play([3, 0, 1, 2].find((d) => slide(s, d)));
  await match(s);
  await shot("play");
  await click("undo");
  assert.equal(await moves(), 59);
  const saved = await read();
  await p.reload({ waitUntil: "domcontentloaded" });
  await click("practice");
  await click("resume");
  assert.deepEqual(await read(), saved);
  assert.equal(await p.$("dialog[open]"), null);
  await click("guide");
  await click("skip");
  await click("home");
  await click("practice");
  await click("abandon");
  await click("begin");
  assert.equal(await moves(), 0);
  assert.equal(await p.$("dialog[open]"), null);
  await click("back");
  await click("practice");
  await click("abandon");
  await click("close");
  console.log("guide, language, reload, undo, abandon passed");
  const cases = JSON.parse(readFileSync("vectors/vectors.json")).cases;
  const collapsed = cases
    .filter((x) => x.expected.game_over)
    .sort((a, b) => a.move_count - b.move_count)[0];
  await open("?seed=" + collapsed.seed + "&mod=" + collapsed.modifier);
  s = initial_board(BigInt(collapsed.seed), collapsed.modifier);
  let illegal = false;
  for (const d of unpack(
    collapsed.move_count,
    Buffer.from(collapsed.packed, "hex"),
  )) {
    if (!illegal) {
      const bad = [0, 1, 2, 3].find((i) => !slide(s, i));
      if (bad !== undefined) {
        await key(bad);
        assert.match(await text("output"), /No shift/);
        assert.equal(await moves(), s.moves);
        illegal = true;
      }
    }
    await play(d);
  }
  assert.ok(illegal);
  await match(s);
  await key(0);
  assert.match(await text("output"), /over/);
  await click("finish");
  assert.equal(
    Number(await text(".results strong")),
    collapsed.expected.final_score,
  );
  await key(3);
  assert.match(await text("output"), /over/);
  await shot("result");
  console.log("illegal move, collapse and lock passed");
  await p.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (value) => (document.body.dataset.challenge = value),
      },
    }),
  );
  await click("challenge");
  const link = new URL(await p.evaluate(() => document.body.dataset.challenge));
  assert.equal(
    link.searchParams.get("challenge"),
    String(collapsed.expected.final_score),
  );
  await open(link.search);
  await waitFor(".target");
  assert.equal((await read()).seed, String(collapsed.seed));
  assert.equal((await read()).modifier, collapsed.modifier);
  const before = await read();
  await open("?seed=1&mod=2&challenge=9");
  await waitFor("dialog[open]");
  assert.match(await text("dialog"), /saved practice/);
  assert.deepEqual(await read(), before);
  await open("?seed=1&mod=4&challenge=9");
  await waitFor("dialog[open]");
  assert.match(await text("dialog"), /Invalid challenge/);
  assert.deepEqual(await read(), before);
  await p.evaluate(() => localStorage.removeItem("om.run.practice"));
  const hole = cases.find((x) => x.expected.bh_reached);
  await open("?seed=" + hole.seed + "&mod=" + hole.modifier);
  s = initial_board(BigInt(hole.seed), hole.modifier);
  for (const d of unpack(hole.move_count, Buffer.from(hole.packed, "hex"))) {
    s = apply_move(s, d);
    if (s.max_tile >= 512) break;
  }
  await p.evaluate(
    (list) => {
      for (const d of list)
        document.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"][d],
          }),
        );
    },
    unpack(hole.move_count, Buffer.from(hole.packed, "hex")).slice(0, s.moves),
  );
  await match(s);
  assert.equal(Number(await text(".stats div b")), s.score);
  await shot("black-hole");
  await click("bank");
  await waitFor(".results");
  assert.match(await text(".results"), /Ranked only|仅排位可领/);
  console.log("Black Hole reached in", s.moves, "moves");
  await open("?mock=1");
  await click("badges");
  await waitFor(".gallery");
  assert.match(await text(".gallery"), /Simulation only|仅限模拟/);
  await click("back");
  await waitFor("#rank");
  await click("rank");
  await waitFor(".board");
  assert.equal(await p.$("#undo"), null);
  const legal = async () => {
    for (const d of [3, 0, 1, 2]) {
      await key(d);
      if (await moves()) return;
    }
    throw Error("No legal move");
  };
  await legal();
  await p.evaluate(() => {
    const b = document.getElementById("bank");
    b.click();
    b.click();
  });
  await waitFor(".results");
  assert.equal(await p.$$eval(".results strong", (a) => a.length), 3);
  await click("leader");
  await click("who0");
  await waitFor("#profile");
  assert.match(await text("#profile"), /synthetic data/);
  assert.match(await text("#profile"), /Current streak0/);
  assert.equal(await p.$$eval("#profile span", (a) => a.length), 4);
  await shot("profile");
  await click("close");
  await click("replay0");
  await waitFor("#verdict[data-match=true]");
  await click("badBytes");
  assert.match(await text("#changed"), /#3/);
  await click("changeMove");
  assert.match(await text("#changed"), /score|error/);
  await click("audit");
  await shot("audit");
  await click("speed");
  await click("watch");
  assert.equal(await moves(), 1);
  await open("?mock=1&mismatch");
  await click("leader");
  await click("replay0");
  await waitFor("#verdict[data-match=false]");
  const day = Math.floor(Date.now() / 86400000),
    player = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";
  await p.evaluate((d) => {
    const a = JSON.parse(sessionStorage.getItem("om.mock"));
    for (const k of ["boards", "logs"]) {
      a[k][d - 2] = a[k][d];
      delete a[k][d];
    }
    sessionStorage.setItem("om.mock", JSON.stringify(a));
  }, day);
  await open("?mock=1");
  await click("leader");
  assert.match(await text("h2"), /Latest verified board/);
  await click("back");
  await click("featured");
  await waitFor("#verdict[data-match=true]");
  const replayLink = "?mock=1&player=" + player + "&replay=";
  await open(replayLink + (day - 2));
  await waitFor("#verdict[data-match=true]");
  for (const bad of ["4294967296", "-1", "%3Cimg%3E", "0&player=x"]) {
    await open(replayLink + bad);
    await waitFor("dialog[open]");
    assert.match(await text("dialog"), /Invalid replay/);
  }
  await open(replayLink + (day - 2) + "&rpcFail");
  await waitFor("#verdict");
  assert.match(await text("#verdict"), /Unable to verify/);
  await open(replayLink.replace(player, player.slice(0, -1) + "A") + day);
  await waitFor("dialog[open]");
  assert.match(await text("dialog"), /Invalid replay/);
  await open(replayLink + day);
  await waitFor("dialog[open]");
  assert.match(await text("dialog"), /unavailable/);
  for (const [flag, selector, expected] of [
    ["mismatch", ".danger", /MISMATCH/],
    ["expired", "output", /expired/],
  ]) {
    await open("?mock=1&" + flag);
    await click("rank");
    await waitFor(".board");
    await legal();
    await click("bank");
    await wait(300);
    assert.match(await text(selector), expected);
    assert.ok(
      await p.evaluate(() =>
        Boolean(JSON.parse(sessionStorage.getItem("om.mock")).active),
      ),
    );
    if (flag === "mismatch") {
      await click("close");
      await click("home");
      await click("rank");
      await click("abandon");
    }
  }
  console.log(
    "mock bank, duplicate, leaderboard replay, mismatch, expiry passed",
  );
  await p.setViewport(mobile);
  await open();
  await click("lang");
  await shot("mobile");
  await click("practice");
  await click("mod3");
  await p.type("#seed", "77");
  await click("begin");
  s = initial_board(77n, 3);
  const client = await p.createCDPSession();
  const box = await (await p.$(".board")).boundingBox();
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  const swipe = async (d) => {
    const dx = [0, 90, 0, -90][d],
      dy = [-90, 0, 90, 0][d];
    for (const [type, touchPoints] of [
      ["touchStart", [{ x, y }]],
      ["touchMove", [{ x: x + dx, y: y + dy }]],
      ["touchEnd", []],
    ])
      await client.send("Input.dispatchTouchEvent", { type, touchPoints });
    s = apply_move(s, d);
  };
  for (let i = 0; i < 5; i++)
    await swipe([3, 0, 1, 2].find((d) => slide(s, d)));
  await match(s);
  for (let i = 0; i < 31; i++) {
    const d = [3, 0, 1, 2].find((d) => slide(s, d));
    await click("move" + d);
    s = apply_move(s, d);
  }
  await match(s);
  assert.equal(await p.evaluate(() => scrollY), 0);
  assert.ok(
    await p.evaluate(() =>
      ["aside", ".stats"].every(
        (q) =>
          Math.abs(
            document.querySelector(q).clientWidth -
              document.querySelector(".board").clientWidth,
          ) < 5,
      ),
    ),
  );
  await shot("mobile-play");
  await click("bank");
  await waitFor(".results");
  await shot("mobile-result");
  assert.equal(Number(await text(".results strong")), s.score);
  for (const width of [320, 375, 430, 768]) {
    await p.setViewport({ ...mobile, width });
    await wait(300);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      "overflow at " + width,
    );
  }
  await p.setViewport(mobile);
  await open(replayLink + (day - 2));
  await waitFor("#verdict[data-match=true]");
  await click("proof");
  await shot("mobile-audit");
  assert.ok(
    await p.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  );
  await click("back");
  await click("who0");
  await waitFor("#profile");
  await shot("mobile-profile");
  assert.ok(
    await p.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  );
  assert.deepEqual(errors, []);
  console.log(
    "mobile touch, direction buttons, layout and offline checks passed",
  );
} finally {
  await browser.close();
}
