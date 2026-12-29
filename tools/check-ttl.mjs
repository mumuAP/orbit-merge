import {
  rpc,
  Contract,
  Address,
  xdr,
  nativeToScVal,
  scValToNative,
} from "@stellar/stellar-sdk";
import { readFileSync } from "node:fs";
const {
  contractId: game,
  badgeContractId: badge,
  badgeProof: p,
} = JSON.parse(readFileSync("deployments/testnet.json"));
const server = new rpc.Server("https://soroban-testnet.stellar.org", {
  timeout: 25000,
});
const items = [];
function add(label, key, args) {
  items.push({ label, key, args });
}
function data(id, name, ...fields) {
  const key = xdr.ScVal.scvVec([
    xdr.ScVal.scvSymbol(name),
    ...fields.map((x) =>
      typeof x === "string"
        ? new Address(x).toScVal()
        : nativeToScVal(x, { type: "u32" }),
    ),
  ]);
  add(
    name +
      " " +
      fields.map((x) => (typeof x === "string" ? x.slice(0, 8) : x)).join(" "),
    xdr.LedgerKey.contractData(
      new xdr.LedgerKeyContractData({
        contract: new Address(id).toScAddress(),
        key,
        durability: xdr.ContractDataDurability.persistent,
      }),
    ),
    "--contract-id " +
      id +
      " --durability persistent --key-xdr " +
      key.toXDR("base64"),
  );
}
async function entries(list) {
  const r = await server.getLedgerEntries(...list.map((i) => i.key));
  return list.map((i) =>
    r.entries.find((x) => x.key.toXDR("base64") === i.key.toXDR("base64")),
  );
}
for (const [name, id] of [
  ["Game", game],
  ["Badge", badge],
]) {
  const key = new Contract(id).getFootprint();
  add(name + " instance", key, "--contract-id " + id);
  const [instance] = await entries([{ key }]);
  if (!instance) throw Error(name + " instance missing");
  const hash = instance.val.contractData.val.instance.executable.wasmHash;
  add(
    name + " Wasm",
    xdr.LedgerKey.contractCode(new xdr.LedgerKeyContractCode({ hash })),
    "--wasm-hash " + Buffer.from(hash.value).toString("hex"),
  );
}
data(game, "Board", p.day);
const [board] = await entries(items.slice(-1));
const players = new Set([
  p.player,
  ...(board
    ? scValToNative(board.val.contractData.val).map((r) => r.player)
    : []),
]);
for (const player of players) {
  data(game, "Log", p.day, player);
  data(game, "Stats", player);
}
data(game, "Token", p.day, p.player);
data(badge, "Record", p.tokenId);
data(badge, "Earned", p.player, p.day);
data(badge, "Owner", p.tokenId);
// Disposable wallet regression documented in testnet-proof.md.
const regressionPlayer =
  "GBLWIRCJLUQV2YEEGVI764FFGL6JZCZ46U27QI5NMZ3RWC3G6N6OD4OJ";
data(game, "Board", 20816);
data(game, "Log", 20816, regressionPlayer);
data(game, "Stats", regressionPlayer);
const results = await entries(items);
const { sequence } = await server.getLatestLedger();
const now = Date.now();
console.log(
  "Snapshot",
  new Date(now).toISOString(),
  "ledger",
  sequence,
  "· estimated at 5 seconds per ledger",
);
console.log(
  "\n| Entry | Live through | Remaining | Estimated expiry UTC |\n|---|---:|---:|---|",
);
const commands = [];
for (const [i, { label, args }] of items.entries()) {
  const live = results[i]?.liveUntilLedgerSeq;
  if (!live) {
    console.log("|", label, "| missing | — | — |");
    process.exitCode = 1;
    continue;
  }
  const left = live - sequence;
  console.log(
    "|",
    label,
    "|",
    live,
    "|",
    left,
    "|",
    new Date(now + left * 5000).toISOString(),
    "|",
  );
  commands.push(
    "stellar contract extend --network testnet --source-account omdeployer --ledgers-to-extend 518400 " +
      args,
  );
}
console.log(
  "\nManual renewal examples for the rows above, in order. Review individually before signing.\n\n```powershell\n" +
    commands.join("\n") +
    "\n```",
);
