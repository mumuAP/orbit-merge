import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import * as ts from "../web/engine/constants.ts";
if (process.argv.length !== 2) throw Error("Usage: node tools/check-names.mjs");
const keys =
  "BOARD_SIZE BOARD_CELLS MOVE_BITS MOVE_UP MOVE_RIGHT MOVE_DOWN MOVE_LEFT MAX_MOVES MAX_PACKED_BYTES SPAWN_FOUR_PCT NEBULA_FOUR_PCT SOLAR_WIND_PERIOD SUPERNOVA_PERIOD MODIFIER_COUNT MOD_CLEAR_SKIES MOD_NEBULA MOD_SOLAR_WIND MOD_SUPERNOVA BLACK_HOLE_EXP BLACK_HOLE_TILE BLACK_HOLE_BONUS COLLAPSE_DIVISOR RUN_TTL_SECONDS MAX_MOVES_PER_SEC MAX_ATTEMPTS_PER_DAY TOP_N SECONDS_PER_DAY SEED_DOMAIN RNG_GOLDEN RNG_MIX_A RNG_MIX_B MOVE_MIX"
    .split(" ")
    .sort();
const data = JSON.parse(fs.readFileSync("vectors/constants.json"));
assert.deepEqual(Object.keys(data).sort(), keys);
assert.deepEqual(Object.keys(ts).sort(), keys);
for (const k of keys)
  assert.equal(typeof ts[k] === "bigint" ? String(ts[k]) : ts[k], data[k], k);
for (const [dir, ext] of [
  ["contracts/orbit-merge/src", "rs"],
  ["web", "ts"],
]) {
  const code = fs
    .readdirSync(dir, { recursive: true })
    .filter((f) => f.endsWith("." + ext))
    .map((f) => fs.readFileSync(dir + "/" + f, "utf8"))
    .join("\n");
  assert.deepEqual(
    [...code.matchAll(/\bconst\s+([A-Z][A-Z_0-9]*)\b/g)]
      .map((m) => m[1])
      .sort(),
    keys,
  );
}
execFileSync(
  process.execPath,
  ["node_modules/typescript/bin/tsc", "--noEmit"],
  { stdio: "inherit" },
);
