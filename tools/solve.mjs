import {
  initial_board,
  slide,
  advance,
  pack,
  result,
} from "../web/engine/index.ts";
import { MAX_MOVES, BLACK_HOLE_TILE } from "../web/engine/constants.ts";
const [, , seed, modifier] = process.argv;
if (
  process.argv.length !== 4 ||
  !/^\d+$/.test(seed) ||
  BigInt(seed) > 0xffffffffffffffffn ||
  !/^[0-3]$/.test(modifier)
)
  throw Error("Usage: node tools/solve.mjs <u64 game seed> <modifier 0-3>");
// Search legal paths for the testnet demonstration. No wallet or signing access.
function quality(board) {
  let last = 16,
    value = 0;
  const order = [0, 1, 2, 3, 7, 6, 5, 4, 8, 9, 10, 11, 15, 14, 13, 12];
  for (let i = 0; i < 16; i++) {
    const e = board[order[i]];
    value += e ? ((16 - i) * e) ** 2 : 2000;
    if (e > last) value -= (e - last) ** 2 * 160;
    last = e;
  }
  return value;
}
let beam = [{ s: initial_board(BigInt(seed), Number(modifier)), path: [] }];
for (let i = 0; i < MAX_MOVES && beam.length; i++) {
  const next = [];
  for (const { s, path } of beam)
    for (let d = 0; d < 4; d++) {
      const t = slide(s, d);
      if (!t) continue;
      const u = advance(t, d);
      if (u.game_over) continue;
      const moves = path.concat(d);
      if (u.max_tile >= BLACK_HOLE_TILE) {
        console.log(
          JSON.stringify({
            packed: Buffer.from(pack(moves)).toString("hex"),
            ...result(u),
          }),
        );
        process.exit(0);
      }
      next.push({ s: u, path: moves, q: quality(u.board) });
    }
  const seen = new Set();
  beam = next
    .sort((a, b) => b.q - a.q)
    .filter(({ s }) => {
      const k = s.board.join(",");
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, 40);
}
throw Error("Search exhausted without a black hole");
