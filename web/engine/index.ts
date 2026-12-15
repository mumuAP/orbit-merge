import * as c from "./constants.ts";
export type Result = {
  score: number;
  final_score: number;
  max_tile: number;
  moves: number;
  game_over: boolean;
  bh_reached: boolean;
  board: number[];
};
export type State = {
  board: number[];
  score: number;
  max_tile: number;
  moves: number;
  game_over: boolean;
  rng: bigint;
  modifier: number;
};
const mask = 0xffffffffffffffffn;
export function next(s: State) {
  s.rng = (s.rng + c.RNG_GOLDEN) & mask;
  let z = s.rng;
  z = ((z ^ (z >> 30n)) * c.RNG_MIX_A) & mask;
  z = ((z ^ (z >> 27n)) * c.RNG_MIX_B) & mask;
  return z ^ (z >> 31n);
}
export async function daySeed(day: number) {
  const domain = new TextEncoder().encode(c.SEED_DOMAIN);
  const b = new Uint8Array(domain.length + 4);
  b.set(domain);
  new DataView(b.buffer).setUint32(domain.length, day);
  return new DataView(await crypto.subtle.digest("SHA-256", b)).getBigUint64(0);
}
function spawn(s: State) {
  const holes = [];
  for (let i = 0; i < 16; i++) if (!s.board[i]) holes.push(i);
  if (!holes.length) return;
  const i = holes[Number(next(s) % BigInt(holes.length))];
  const e =
    Number(next(s) % 100n) <
    (s.modifier === c.MOD_NEBULA ? c.NEBULA_FOUR_PCT : c.SPAWN_FOUR_PCT)
      ? 2
      : 1;
  s.board[i] = e;
  s.max_tile = Math.max(s.max_tile, 1 << e);
}
export function initial_board(seed: bigint, modifier: number): State {
  if (
    !Number.isInteger(modifier) ||
    modifier < 0 ||
    modifier >= c.MODIFIER_COUNT ||
    seed < 0n ||
    seed > mask
  )
    throw Error("12");
  const s = {
    rng: seed,
    modifier,
    board: Array(16).fill(0),
    score: 0,
    moves: 0,
    max_tile: 0,
    game_over: false,
  };
  spawn(s);
  spawn(s);
  return s;
}
export function collapsed(b: number[]) {
  for (let i = 0; i < 16; i++)
    if (!b[i] || (i % 4 && b[i] === b[i - 1]) || (i >= 4 && b[i] === b[i - 4]))
      return false;
  return true;
}
export type Trace = { from: number; to: number; merge: boolean }[];
const lanes = Array.from({ length: 4 }, (_, d) =>
  Array.from({ length: 16 }, (_, i) => {
    const r = i >> 2,
      j = i % 4;
    return [r + j * 4, r * 4 + 3 - j, r + 12 - j * 4, r * 4 + j][d];
  }),
);
// Return an independent pre-spawn state. Optional trace powers slide animation.
export function slide(s: State, d: number, trace?: Trace) {
  const line = lanes[d];
  if (!line) return null;
  const b = Array(16).fill(0);
  let changed = false,
    score = s.score,
    max = s.max_tile;
  for (let r = 0; r < 16; r += 4) {
    let k = r,
      prev = 0;
    for (let j = r; j < r + 4; j++) {
      const from = line[j],
        e = s.board[from];
      if (!e) continue;
      const merge = prev === e,
        to = line[merge ? k - 1 : k++];
      if (merge) {
        const v = 2 << e;
        score += v;
        if (v >= c.BLACK_HOLE_TILE && max < c.BLACK_HOLE_TILE)
          score += c.BLACK_HOLE_BONUS;
        max = Math.max(max, v);
        b[to]++;
        prev = 0;
      } else {
        b[to] = prev = e;
      }
      if (from !== to) changed = true;
      trace?.push({ from, to, merge });
    }
  }
  return changed ? { ...s, board: b, score, max_tile: max } : null;
}
export function advance(t: State, d: number) {
  t.moves++;
  t.rng ^= ((BigInt(d + 1) * c.MOVE_MIX) & mask) ^ BigInt(t.moves);
  spawn(t);
  if (t.modifier === c.MOD_SOLAR_WIND && t.moves % c.SOLAR_WIND_PERIOD === 0)
    spawn(t);
  if (t.modifier === c.MOD_SUPERNOVA && t.moves % c.SUPERNOVA_PERIOD === 0) {
    let pos = -1;
    for (let i = 0; i < 16; i++)
      if (t.board[i] && (pos < 0 || t.board[i] < t.board[pos])) pos = i;
    t.board[pos] = 0;
  }
  t.game_over = collapsed(t.board);
  return t;
}
export function apply_move(s: State, d: number, trace?: Trace) {
  if (s.game_over || s.moves >= c.MAX_MOVES) throw Error("2");
  const t = slide(s, d, trace);
  if (!t) throw Error("1");
  return advance(t, d);
}
export function result(s: State): Result {
  return {
    score: s.score,
    final_score: s.game_over
      ? Math.floor(s.score / c.COLLAPSE_DIVISOR)
      : s.score,
    max_tile: s.max_tile,
    moves: s.moves,
    game_over: s.game_over,
    bh_reached: s.max_tile >= c.BLACK_HOLE_TILE,
    board: s.board,
  };
}
export function pack(path: number[]) {
  const b = new Uint8Array(Math.ceil(path.length / 4));
  path.forEach((d, i) => {
    if (!Number.isInteger(d) || d < 0 || d > 3) throw Error("1");
    b[i >> 2] |= d << (2 * (i % 4));
  });
  return b;
}
export function unpack(n: number, b: Uint8Array) {
  if (!Number.isInteger(n) || n < 1 || n > c.MAX_MOVES) throw Error("4");
  if (
    b.length !== Math.ceil(n / 4) ||
    (n % 4 && b[b.length - 1] >> (2 * (n % 4)))
  )
    throw Error("3");
  return Array.from({ length: n }, (_, i) => (b[i >> 2] >> (2 * (i % 4))) & 3);
}
export function replay(seed: bigint, m: number, n: number, b: Uint8Array) {
  return result(
    unpack(n, b).reduce((s, d) => apply_move(s, d), initial_board(seed, m)),
  );
}
export function same(a: Result, b: Result) {
  return (Object.keys(a) as (keyof Result)[]).every(
    (k) => JSON.stringify(a[k]) === JSON.stringify(b[k]),
  );
}
