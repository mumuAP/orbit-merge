import {
  Account,
  Contract,
  Networks,
  StrKey,
  TransactionBuilder,
  nativeToScVal as val,
} from "@stellar/stellar-sdk";
if (process.argv.length !== 2) throw Error("Usage: node tools/size.mjs");
// Zero byte placeholders for serialization only. No account or contract is used.
for (const n of [100, 300, 600, 1000, 2048]) {
  const zero = Buffer.alloc(32);
  const tx = new TransactionBuilder(
    new Account(StrKey.encodeEd25519PublicKey(zero), "0"),
    { fee: "100", networkPassphrase: Networks.TESTNET },
  )
    .addOperation(
      new Contract(StrKey.encodeContract(zero)).call(
        "simulate",
        val(77n, { type: "u64" }),
        val(3, { type: "u32" }),
        val(n, { type: "u32" }),
        val(Buffer.alloc(Math.ceil(n / 4))),
      ),
    )
    .setTimeout(60)
    .build();
  console.log(n, tx.toEnvelope().toXDR().length);
}
