import {
  Account,
  Contract,
  Networks,
  StrKey,
  TransactionBuilder,
  nativeToScVal as val,
  rpc,
  xdr,
  scValToNative,
} from "@stellar/stellar-sdk";
import { readFileSync } from "node:fs";
import { replay, same } from "../web/engine/index.ts";
if (process.argv.length !== 2) throw Error("Usage: node tools/meter-chain.mjs");
const { contractId } = JSON.parse(readFileSync("deployments/testnet.json"));
const url = "https://soroban-testnet.stellar.org";
const cases = JSON.parse(readFileSync("vectors/vectors.json")).cases;
for (const v of cases.filter((v) => v.move_count === 2048)) {
  for (const n of [100, 300, 600, 1000, 2048]) {
    const b = Buffer.from(v.packed, "hex").subarray(0, n / 4);
    const tx = new TransactionBuilder(
      new Account(StrKey.encodeEd25519PublicKey(Buffer.alloc(32)), "0"),
      { fee: "100", networkPassphrase: Networks.TESTNET },
    )
      .addOperation(
        new Contract(contractId).call(
          "simulate",
          val(BigInt(v.seed), { type: "u64" }),
          val(v.modifier, { type: "u32" }),
          val(n, { type: "u32" }),
          val(b),
        ),
      )
      .setTimeout(120)
      .build();
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "simulateTransaction",
        params: { transaction: tx.toXDR() },
      }),
    });
    const { result: s } = await response.json();
    if (!s?.results?.length) throw Error(s?.error || "RPC failed");
    const a = scValToNative(xdr.ScVal.fromXDR(s.results[0].xdr, "base64"));
    a.board = Array.from(a.board);
    if (!same(replay(BigInt(v.seed), v.modifier, n, b), a))
      throw Error("Mismatch");
    const r = xdr.SorobanTransactionData.fromXDR(
      s.transactionData,
      "base64",
    ).resources;
    const assembled = rpc.assembleTransaction(tx, s).build();
    console.log(
      JSON.stringify({
        m: v.modifier,
        n,
        ledger: s.latestLedger,
        cpu: r.instructions,
        cost: s.cost,
        read: r.diskReadBytes,
        write: r.writeBytes,
        bytes: assembled.toEnvelope().toXDR().length,
        fee: s.minResourceFee,
      }),
    );
  }
}
