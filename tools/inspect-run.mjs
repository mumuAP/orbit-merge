import {
  Account,
  Address,
  Contract,
  Networks,
  TransactionBuilder,
  StrKey,
  nativeToScVal,
  scValToNative,
  rpc,
} from "@stellar/stellar-sdk";
import { readFileSync } from "node:fs";
import { replay, same } from "../web/engine/index.ts";
const [d, player] = process.argv.slice(2);
if (
  process.argv.length !== 4 ||
  !/^(0|[1-9]\d{0,9})$/.test(d) ||
  Number(d) > 4294967295 ||
  !StrKey.isValidEd25519PublicKey(player)
)
  throw Error("Usage: node tools/inspect-run.mjs <UTC day number> <G address>");
const server = new rpc.Server("https://soroban-testnet.stellar.org", {
  timeout: 25000,
});
const game = new Contract(
  JSON.parse(readFileSync("deployments/testnet.json")).contractId,
);
const u32 = (n) => nativeToScVal(n, { type: "u32" });
async function read(method, ...args) {
  const tx = new TransactionBuilder(
    new Account(StrKey.encodeEd25519PublicKey(new Uint8Array(32)), "0"),
    { fee: "100", networkPassphrase: Networks.TESTNET },
  )
    .addOperation(game.call(method, ...args))
    .setTimeout(60)
    .build();
  const sim = await server.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim) || !sim.result)
    throw Error("Unable to simulate " + method);
  return scValToNative(sim.result.retval);
}
const day = u32(Number(d));
const row = (await read("get_board", day)).find((x) => x.player === player);
const log = await read("get_replay", day, new Address(player).toScVal());
if (!row || !log) throw Error("Replay unavailable or displaced");
const { seed, modifier, move_count: n, packed } = log;
const local = replay(seed, modifier, n, packed);
const remote = await read(
  "simulate",
  nativeToScVal(seed, { type: "u64" }),
  u32(modifier),
  u32(n),
  nativeToScVal(packed),
);
remote.board = Array.from(remote.board);
const match =
  same(local, remote) &&
  row.final_score === local.final_score &&
  row.max_tile === local.max_tile &&
  row.moves === local.moves &&
  row.collapsed === local.game_over &&
  row.bh === local.bh_reached;
console.log({ row, local, remote, match });
if (!match) process.exitCode = 1;
