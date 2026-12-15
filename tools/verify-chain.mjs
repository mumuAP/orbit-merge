import { readFileSync } from "node:fs";
import { randomInt } from "node:crypto";
import {
  Account,
  Contract,
  Networks,
  TransactionBuilder,
  rpc,
  nativeToScVal as val,
  StrKey,
  scValToNative,
} from "@stellar/stellar-sdk";
import {
  pack,
  apply_move,
  initial_board,
  slide,
  replay,
  same,
} from "../web/engine/index.ts";
if (process.argv.length !== 2)
  throw Error("Usage: node tools/verify-chain.mjs");
const { contractId } = JSON.parse(readFileSync("deployments/testnet.json"));
if (!StrKey.isValidContract(contractId))
  throw Error("No testnet deployment configured");
const server = new rpc.Server("https://soroban-testnet.stellar.org", {
  timeout: 25000,
});
const account = StrKey.encodeEd25519PublicKey(Buffer.alloc(32));
for (let i = 0; i < 32; i++) {
  const seed = BigInt(randomInt(2 ** 46)),
    m = i % 4,
    path = [];
  let s = initial_board(seed, m);
  const cap = i % 2 === 0 ? randomInt(1, 201) : 2048;
  while (!s.game_over && s.moves < cap) {
    const ds = [0, 1, 2, 3].filter((d) => slide(s, d));
    const d = ds[randomInt(ds.length)];
    s = apply_move(s, d);
    path.push(d);
  }
  const b = pack(path);
  const tx = new TransactionBuilder(new Account(account, "0"), {
    fee: "100",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(
      new Contract(contractId).call(
        "simulate",
        val(seed, { type: "u64" }),
        val(m, { type: "u32" }),
        val(path.length, { type: "u32" }),
        val(b),
      ),
    )
    .setTimeout(60)
    .build();
  const sim = await server.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim) || !sim.result)
    throw Error("Testnet simulation failed at case " + i);
  const a = scValToNative(sim.result.retval);
  a.board = Array.from(a.board);
  if (!same(replay(seed, m, path.length, b), a)) {
    console.error(
      "\x1b[31mENGINE MISMATCH\x1b[0m",
      String(seed),
      m,
      JSON.stringify(path),
    );
    process.exit(1);
  }
}
console.log("PASS testnet parity 32/32", contractId, new Date().toISOString());
