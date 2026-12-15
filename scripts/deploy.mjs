// Future opt-in operation only. Uses existing, funded testnet identities.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { resolve } from "node:path";
import { rpc, StrKey, scValToNative } from "@stellar/stellar-sdk";
import {
  initial_board,
  slide,
  advance,
  pack,
  same,
  result,
} from "../web/engine/index.ts";
if (
  process.argv.length !== 3 ||
  process.argv[2] !== "--deploy-and-prove-testnet"
)
  throw Error(
    "Usage after approval: node scripts/deploy.mjs --deploy-and-prove-testnet",
  );
const config = "deployments/testnet.json";
const data = JSON.parse(fs.readFileSync(config, "utf8"));
if (
  data.contractId ||
  data.network !== "testnet" ||
  fs.existsSync("docs/testnet-proof.md")
)
  throw Error("Refusing to replace an existing deployment or proof");
const root = resolve("../orbit-merge-private/stellar-config");
const env = { ...process.env, STELLAR_CONFIG_HOME: root };
for (const name of [
  "STELLAR_RPC_URL",
  "STELLAR_NETWORK",
  "STELLAR_NETWORK_PASSPHRASE",
  "STELLAR_RPC_HEADERS",
  "STELLAR_SECRET_KEY",
])
  delete env[name];
function cli(...args) {
  const r = spawnSync("stellar", ["--config-dir", root, ...args], {
    env,
    encoding: "utf8",
    windowsHide: true,
  });
  if (r.status !== 0)
    throw Error(
      "Stellar CLI failed at " +
        args.slice(0, 2).join(" ") +
        ". Check public transaction history before retrying.",
    );
  return { out: r.stdout.trim(), logs: r.stderr };
}
const names = ["omdeployer", "alice", "bob", "carol"];
const accounts = names.map((x) => cli("keys", "address", x).out);
if (
  !accounts.every((x) => StrKey.isValidEd25519PublicKey(x)) ||
  new Set(accounts).size !== 4
)
  throw Error("Four distinct configured public addresses required");
const url = "https://soroban-testnet.stellar.org";
const net = [
  "--rpc-url",
  url,
  "--network-passphrase",
  "Test SDF Network ; September 2015",
];
const server = new rpc.Server(url, { timeout: 20000 });
for (const x of accounts) await server.getAccount(x);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const persist = () =>
  fs.writeFileSync(config, JSON.stringify(data, null, 2) + "\n");
const history = [];
async function confirm(exec, action) {
  const hashes = [...exec.logs.matchAll(/\b[0-9a-f]{64}\b/gi)].map((m) => m[0]);
  for (const hash of hashes.reverse()) {
    const r = await server.getTransaction(hash);
    if (r.status === "SUCCESS" && r.returnValue) {
      const val = scValToNative(r.returnValue);
      if (action === "deploy" && val !== data.contractId) continue;
      const stamp = new Date(r.createdAt * 1000).toISOString();
      history.push({ action, hash, stamp });
      if (action === "deploy") data.deployHash = hash;
      else data.transactions.push({ action, hash, stamp });
      persist();
      return val;
    }
  }
  throw Error(
    "No validated " +
      action +
      " hash. Inspect testnet history. Do not redeploy blindly.",
  );
}
cli("contract", "build");
const deploy = cli(
  "contract",
  "deploy",
  "--wasm",
  "target/wasm32v1-none/release/orbit_merge.wasm",
  "--source-account",
  names[0],
  ...net,
  "--",
  "--admin",
  accounts[0],
);
data.contractId = deploy.out;
if (!StrKey.isValidContract(data.contractId))
  throw Error("Inspect deployment output before continuing");
persist();
await confirm(deploy, "deploy");
const invoke = (i, send, method, ...args) =>
  cli(
    "contract",
    "invoke",
    "--contract-id",
    data.contractId,
    "--source-account",
    names[i],
    ...net,
    "--send",
    send ? "yes" : "no",
    "--",
    method,
    ...args,
  );
const safe = (x) =>
  JSON.stringify(x, (_, v) => (typeof v === "bigint" ? String(v) : v));
const snapshots = [];
function plan(seed, modifier, i) {
  let s = initial_board(seed, modifier),
    path = [];
  while (!s.game_over && s.moves < 2048) {
    let best = -Infinity,
      choice;
    for (const d of [3, 0, 1, 2]) {
      const t = slide(s, d);
      if (!t) continue;
      const u = advance(t, d);
      const score =
        i === 2
          ? 0
          : u.board.reduce(
              (v, e, k) =>
                v + (e === 0 ? 45 : 0) + e * (7 - (k % 4) - (k >> 2)),
              0,
            ) +
            Math.log2(1 + u.score - s.score) * 2 -
            (u.game_over ? 500 : 0);
      if (score > best) {
        best = score;
        choice = [d, u];
      }
    }
    path.push(choice[0]);
    s = choice[1];
    if ((i === 1 && s.moves >= 30) || (i === 3 && s.max_tile >= 512)) break;
  }
  return {
    n: s.moves,
    packed: Buffer.from(pack(path)).toString("hex"),
    local: result(s),
  };
}
for (let i = 1; i <= 3; i++) {
  const player = ["--player", accounts[i]];
  const prediction = invoke(i, false, "start_run", ...player).out;
  const a = await confirm(invoke(i, true, "start_run", ...player), "start_run");
  const active = invoke(i, false, "get_active_run", ...player).out;
  if (!active.includes(String(a.seed))) throw Error("Active seed differs");
  const { n, packed, local } = plan(BigInt(a.seed), a.modifier, i);
  const args = ["--move_count", String(n), "--packed", packed];
  const simulated = JSON.parse(
    invoke(
      i,
      false,
      "simulate",
      "--seed",
      String(a.seed),
      "--modifier",
      String(a.modifier),
      ...args,
    ).out,
  );
  simulated.board = Array.from(Buffer.from(simulated.board, "hex"));
  if (!same(local, simulated)) throw Error("ENGINE MISMATCH before submission");
  await pause((Math.ceil(n / 4) + 8) * 1000);
  const r = await confirm(
    invoke(i, true, "submit_run", ...player, ...args),
    "submit_run",
  );
  r.board = Array.from(r.board);
  if (!same(local, r)) throw Error("ENGINE MISMATCH in receipt");
  const day = ["--day", String(a.day)];
  snapshots.push({
    at: new Date().toISOString(),
    prediction,
    active,
    r,
    board: invoke(i, false, "get_board", ...day).out,
    replay: invoke(i, false, "get_replay", ...day, ...player).out,
  });
}
const parity = spawnSync(process.execPath, ["tools/verify-chain.mjs"], {
  encoding: "utf8",
});
if (parity.status !== 0)
  throw Error("Live comparison failed. Rerun verify-chain for diagnostics.");
const links = history.map(
  (x) =>
    "- " +
    x.stamp +
    " " +
    x.action +
    " [" +
    x.hash +
    "](https://stellar.expert/explorer/testnet/tx/" +
    x.hash +
    ")",
);
fs.writeFileSync(
  "docs/testnet-proof.md",
  [
    "# Testnet evidence",
    data.contractId,
    ...links,
    parity.stdout,
    "```json",
    ...snapshots.map(safe),
    "```",
  ].join("\n\n"),
  { flag: "wx" },
);
fs.appendFileSync("docs/RESOURCE_BUDGET.md", "\n" + parity.stdout);
if (
  spawnSync(process.execPath, ["tools/build.mjs"], { stdio: "inherit" })
    .status !== 0
)
  throw Error("Rebuild required");
