import assert from "node:assert/strict";
import fs from "node:fs";
import { replay, daySeed, pack, unpack } from "../web/engine/index.ts";
if (process.argv.length !== 2) throw Error("Usage: node tools/parity.mjs");
const { days, cases } = JSON.parse(fs.readFileSync("vectors/vectors.json"));
for (const x of days) {
  const seed = await daySeed(x.day);
  assert.equal(String(seed), x.seed);
  assert.equal(Number(seed % 4n), x.modifier);
}
assert.ok(
  cases.length >= 40 &&
    cases.some((x) => x.move_count === 2048) &&
    cases.some((x) => x.expected.game_over) &&
    cases.some((x) => x.expected.bh_reached),
);
for (const x of cases) {
  const b = Buffer.from(x.packed, "hex");
  assert.deepEqual(
    replay(BigInt(x.seed), x.modifier, x.move_count, b),
    x.expected,
  );
  assert.equal(
    Buffer.from(pack(unpack(x.move_count, b))).toString("hex"),
    x.packed,
  );
}
for (const [n, b] of [
  [0, []],
  [2049, []],
  [3, [64]],
  [5, [0]],
])
  assert.throws(() => unpack(n, new Uint8Array(b)));
console.log(cases.length, "runs and", days.length, "UTC seeds match");
