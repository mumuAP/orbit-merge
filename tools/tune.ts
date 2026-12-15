import {
  initial_board,
  slide,
  advance,
  result,
  type State,
} from "../web/engine/index.ts";
import * as c from "../web/engine/constants.ts";
import { writeFileSync } from "node:fs";
const quick = process.argv[2] === "--quick";
if (process.argv.length !== (quick ? 3 : 2))
  throw Error("Usage: node tools/tune.ts [--quick]");
const order = [3, 0, 1, 2];
let random = 13981;
function rand() {
  random = (Math.imul(1664525, random) + 1013904223) >>> 0;
  return random / 4294967296;
}
function evaluate(b: number[]) {
  let empty = 0,
    pairs = 0,
    penalty = 0,
    reverse = 0;
  for (let i = 0; i < 16; i++) {
    const x = b[i];
    if (!x) empty++;
    if (i % 4) {
      const y = b[i - 1];
      penalty += Math.max(0, x - y);
      reverse += Math.max(0, y - x);
      if (x && x === y) pairs++;
    }
    if (i >= 4) {
      const y = b[i - 4];
      penalty += Math.max(0, x - y);
      reverse += Math.max(0, y - x);
      if (x && x === y) pairs++;
    }
  }
  return 4 * empty + 2 * pairs - Math.min(penalty, reverse);
}
function average(t: State) {
  const b = t.board,
    p = (t.modifier === 1 ? c.NEBULA_FOUR_PCT : c.SPAWN_FOUR_PCT) / 100;
  let n = 0,
    v = 0;
  for (let i = 0; i < 16; i++)
    if (!b[i]) {
      b[i] = 1;
      v += evaluate(b) * (1 - p);
      b[i] = 2;
      v += evaluate(b) * p;
      b[i] = 0;
      n++;
    }
  return v / n;
}
// With a known seed, the chance node is a point mass.
const cache = new Map<string, number>();
function search(s: State, depth: number): number {
  if (s.game_over) return -10000;
  if (!depth) {
    const key = String.fromCharCode(...s.board);
    let v = cache.get(key);
    if (v === undefined) {
      v = evaluate(s.board);
      if (cache.size > 60000) cache.clear();
      cache.set(key, v);
    }
    return v;
  }
  let best = -Infinity;
  for (const d of order) {
    const t = slide(s, d);
    if (t) best = Math.max(best, search(advance(t, d), depth - 1));
  }
  return best;
}
function choose(s: State, bot: string) {
  let best = -Infinity,
    pick = -1;
  for (const d of order) {
    const t = slide(s, d);
    if (!t) continue;
    if (bot === "corner") return d;
    const band = s.max_tile < 128 ? 8 : 24;
    const v =
      bot === "random"
        ? rand()
        : bot === "greedy"
          ? t.score
          : bot === "smart"
            ? Math.round(average(t) / band) * band + (t.score - s.score)
            : search(advance(t, d), 1);
    if (v > best) {
      best = v;
      pick = d;
    }
  }
  return pick;
}
const policies = ["never", "512", "tight 256", "150", "40"];
const bots = ["random", "corner", "greedy", "smart", "expectimax"];
let table = "",
  policy = "";
for (let mod = 0; mod < 4; mod++) {
  for (const bot of bots) {
    const count =
      bot === "expectimax" ? (quick ? 20 : 120) : quick ? 200 : 1000;
    const rows: State[] = [],
      banks: State[][] = policies.map(() => []);
    for (let i = 0; i < count; i++) {
      let s = initial_board(
        BigInt.asUintN(64, BigInt(i + 17) * c.RNG_GOLDEN),
        mod,
      );
      while (!s.game_over && s.moves < c.MAX_MOVES) {
        const d = choose(s, bot);
        s = advance(slide(s, d)!, d);
        if (bot === "smart") {
          const stop = [
            false,
            s.max_tile >= 512,
            s.max_tile >= 256 && s.board.filter((x) => !x).length <= 2,
            s.moves >= 150,
            s.moves >= 40,
          ];
          banks.forEach((a, j) => {
            if (a.length === i && stop[j]) a.push(s);
          });
        }
      }
      rows.push(s);
      banks.forEach((a) => {
        if (a.length === i) a.push(s);
      });
    }
    const rate = (a: State[], f: (s: State) => boolean) =>
      ((100 * a.filter(f).length) / a.length).toFixed(1);
    const tile = (n: number) => rate(rows, (s) => s.max_tile >= n);
    const quant = (f: (s: State) => number, p: number) =>
      rows.map(f).sort((a, b) => a - b)[Math.ceil(p * count) - 1];
    const score = (s: State) => result(s).final_score,
      moves = (s: State) => s.moves;
    const line = [
      mod,
      bot,
      count,
      tile(128),
      tile(256),
      tile(512),
      tile(1024),
      rate(rows, (s) => s.game_over),
      rate(rows, (s) => s.game_over && s.moves < 40),
      quant(moves, 0.5),
      quant(moves, 0.9),
      quant(score, 0.1),
      quant(score, 0.5),
      quant(score, 0.9),
      (quant(score, 0.9) / quant(score, 0.1)).toFixed(2),
    ].join("|");
    table += "|" + line + "|\n";
    console.log(line);
    if (bot === "smart")
      banks.forEach(
        (a, j) =>
          (policy +=
            "|" +
            [
              mod,
              policies[j],
              (a.reduce((sum, s) => sum + score(s), 0) / a.length).toFixed(1),
              rate(a, (s) => s.max_tile >= 512),
              rate(a, (s) => s.game_over),
            ].join("|") +
            "|\n"),
      );
  }
}
console.log(policy);
if (!quick)
  writeFileSync(
    "docs/TUNING.md",
    `# Local deterministic bot study

Run with npm run tune. Same seed sequence in each group, (17 + trial) × RNG_GOLDEN modulo 2^64. Modes 0 to 3 are Clear Skies, Nebula, Solar Wind and Supernova. Four rates ${c.SPAWN_FOUR_PCT}% and ${c.NEBULA_FOUR_PCT}%, periods ${c.SOLAR_WIND_PERIOD} and ${c.SUPERNOVA_PERIOD}, bonus ${c.BLACK_HOLE_BONUS}, collapse divisor ${c.COLLAPSE_DIVISOR}.

Random uses a reproducible uniform choice. Corner and greedy break ties left, up, right, down. Smart averages ordinary spawn outcomes one ply ahead using space, pair and corner heuristics. It rounds the expected position to 8-point bands while building to 128, then 24-point bands before adding exact merge points, so small differences are ties. It ignores scheduled events in its forecast. Depth-two expectimax uses exact history-dependent spawns and cached evaluations. Rates are percentages. Quantiles use nearest rank. Spread is score p90/p10. No early banking in this first table.

|Mode|Bot|N|128+|256+|512+|1024+|Collapse|Crash <40|Moves p50|p90|Score p10|p50|p90|Spread|
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
${table}
## Smart banking

First qualifying move per policy. Tight means two or fewer empty cells after reaching 256. Collapse takes precedence on a terminal move.

|Mode|Policy|Mean final|512+ %|Collapse %|
|---|---|---|---|---|
${policy}`,
  );
