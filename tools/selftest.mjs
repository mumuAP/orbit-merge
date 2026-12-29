import { spawnSync } from "node:child_process";
if (process.argv.length !== 2) throw Error("Usage: node tools/selftest.mjs");
for (const [name, tool, args] of [
  ["Rust and vectors", "cargo", ["test", "--locked"]],
  ["names and strict types", process.execPath, ["tools/check-names.mjs"]],
  ["profile logic", process.execPath, ["--test", "tools/profile.test.mjs"]],
  ["TS parity", process.execPath, ["tools/parity.mjs"]],
  ["quick tuner", process.execPath, ["tools/tune.ts", "--quick"]],
  ["standalone build", process.execPath, ["tools/build.mjs"]],
  ["desktop and mobile", process.execPath, ["tools/uitest.mjs"]],
]) {
  const r = spawnSync(tool, args, { stdio: "inherit" });
  console.log(r.status === 0 ? "PASS" : "FAIL", name);
  if (r.status !== 0) process.exitCode = 1;
}
