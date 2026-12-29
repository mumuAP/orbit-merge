import {
  rpc,
  Account,
  Keypair,
  Address,
  Contract,
  Networks,
  StrKey,
  TransactionBuilder,
  nativeToScVal,
  scValToNative,
} from "@stellar/stellar-sdk";
import {
  requestAccess,
  signTransaction,
  getNetwork,
} from "@stellar/freighter-api";
import { contractId, endpoint, external } from "./index.ts";
import type { Result } from "../engine/index.ts";
import * as constants from "../engine/constants.ts";
const server = new rpc.Server(endpoint, { timeout: 20000 });
type Arg = number | string | bigint | Uint8Array;
function operation(method: string, args: Arg[], target = contractId) {
  return new Contract(target).call(
    method,
    ...args.map((x) =>
      typeof x === "string"
        ? new Address(x).toScVal()
        : typeof x === "number"
          ? nativeToScVal(x, { type: "u32" })
          : typeof x === "bigint"
            ? nativeToScVal(x, { type: "u64" })
            : nativeToScVal(x),
    ),
  );
}
const networkPassphrase = Networks.TESTNET;
async function preview(
  method: string,
  args: Arg[],
  source?: string,
  target = contractId,
) {
  const account = source
    ? await server.getAccount(source)
    : new Account(StrKey.encodeEd25519PublicKey(new Uint8Array(32)), "0");
  const tx = new TransactionBuilder(account, { networkPassphrase, fee: "100" })
    .addOperation(operation(method, args, target))
    .setTimeout(120)
    .build();
  const sim = await server.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim) || !sim.result) {
    const msg = rpc.Api.isSimulationError(sim) ? sim.error : "";
    throw Error(msg.match(/Error\(Contract, #(\d+)\)/)?.[1] || "rpc");
  }
  return { tx, sim, value: scValToNative(sim.result.retval) };
}
export async function read<T>(method: string, ...args: Arg[]): Promise<T> {
  return (await preview(method, args)).value;
}
export async function readBadge<T>(
  target: string,
  method: string,
  ...args: Arg[]
): Promise<T> {
  return (await preview(method, args, undefined, target)).value;
}
async function network() {
  const n = await getNetwork();
  if (n.networkPassphrase !== networkPassphrase) throw Error("wallet");
}
const slot = "om.testnet.key";
function localKey(reset = false) {
  try {
    const saved = localStorage.getItem(slot);
    if (saved && !reset) return Keypair.fromSecret(saved);
    const pair = Keypair.random();
    localStorage.setItem(slot, pair.secret());
    return pair;
  } catch {
    throw Error("storage");
  }
}
export function localAddress(reset = false) {
  return localKey(reset).publicKey();
}
let funding: Promise<void> | undefined;
async function fund(address: string) {
  const check = () =>
    fetch("https://horizon-testnet.stellar.org/accounts/" + address, {
      signal: AbortSignal.timeout(12000),
      cache: "no-store",
    });
  try {
    const before = await check();
    if (before.ok) return;
    if (before.status !== 404) throw Error();
    const res = await fetch("https://friendbot.stellar.org/?addr=" + address, {
      signal: AbortSignal.timeout(40000),
      cache: "no-store",
    });
    if (!res.ok && !(await check()).ok) throw Error();
  } catch {
    throw Error("fund");
  }
}
export function ensureFunded() {
  return (funding ??= fund(localAddress()).catch((e) => {
    funding = undefined;
    throw e;
  }));
}
async function extension() {
  const { address, error } = await requestAccess();
  if (error || !address) throw Error("wallet");
  await network();
  return address;
}
export async function connect() {
  const address = external ? await extension() : localAddress();
  if (!external) await ensureFunded();
  const params = await read<Record<string, unknown>>("params");
  for (const [k, v] of Object.entries(constants))
    if (String(params[k]) !== String(v)) throw Error("params");
  return address;
}
export async function write(
  method: string,
  address: string,
  args: Arg[],
  check?: (r: Result) => void,
) {
  if (external) await network();
  const { tx, sim, value } = await preview(method, [address, ...args], address);
  check?.(value);
  const ready = rpc.assembleTransaction(tx, sim).build();
  let envelope;
  if (!external) {
    const pair = localKey();
    if (pair.publicKey() !== address) throw Error("owner");
    ready.sign(pair);
    envelope = ready;
  } else {
    const signed = await signTransaction(ready.toXDR(), {
      address,
      networkPassphrase,
    });
    if (signed.error || !signed.signedTxXdr) throw Error("wallet");
    envelope = TransactionBuilder.fromXDR(
      signed.signedTxXdr,
      networkPassphrase,
    );
    if (String(envelope.hash()) !== String(ready.hash())) throw Error("wallet");
  }
  const sent = await server.sendTransaction(envelope);
  if (!["PENDING", "DUPLICATE"].includes(sent.status)) throw Error("rpc");
  for (let i = 0; i < 40; i++) {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const receipt = await server.getTransaction(sent.hash);
    if (receipt.status === "SUCCESS") return sent.hash;
    if (receipt.status === "FAILED") throw Error("rpc");
  }
  throw Error("timeout");
}

export function validPlayer(player: string) {
  return StrKey.isValidEd25519PublicKey(player);
}
