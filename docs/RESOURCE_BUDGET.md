# Testnet replay budget

On 2026-12-15, Stellar CLI 30.0.1 could not connect directly with `stellar network settings --network testnet`. We repeated the settings query through a temporary loopback forwarder to https://soroban-testnet.stellar.org with the explicit testnet passphrase. Network info confirmed protocol 30. The live per-transaction limits were 400,000,000 instructions, 41,943,040 bytes memory, 132,096 bytes transaction size, 200,000 disk read bytes and 132,096 write bytes. Contract data entries are limited to 65,536 bytes and code to 131,072 bytes.

**Keep one transaction at 2,048 moves.** The largest replay budget was 76,419,132 instructions (19.10% of the limit), below the 160,000,000 instruction threshold. For that Solar Wind path the 100–2,048 slope was 37,310 instructions per move (rounded). This is a sample, not a worst-case bound.

Run `node tools/meter-chain.mjs` to repeat. Each row uses a seed 77 vector prefix from vectors/vectors.json. We called simulateTransaction on the deployed contract's simulate method and compared all fields with TypeScript. CPU is the RPC transactionData instruction budget including padding. Bytes measure the assembled unsigned envelope. Fee is minResourceFee in stroops. Disk reads and writes were zero bytes throughout. RPC did not return memory usage. These read-only calls exclude submit_run authorization, ranking, storage and rent. See the separate local submission measurements below.

|Modifier|Ledger|Moves|CPU budget|Bytes|Fee|
|---|---:|---:|---:|---:|---:|
|Clear|6260037|100|3684248|336|7978|
|Clear|6260037|300|10452403|384|10114|
|Clear|6260037|600|20711002|460|13357|
|Clear|6260037|1000|34616401|560|17746|
|Clear|6260038|2048|72830687|820|29777|
|Solar Wind|6260038|100|3739352|336|7994|
|Solar Wind|6260038|300|10535969|384|10139|
|Solar Wind|6260038|600|21437849|460|13575|
|Solar Wind|6260038|1000|36622764|560|18348|
|Solar Wind|6260039|2048|76419132|820|30853|
|Supernova|6260039|100|3690904|336|7980|
|Supernova|6260039|300|10570044|384|10150|
|Supernova|6260039|600|21011940|460|13447|
|Supernova|6260039|1000|35252523|560|17937|
|Supernova|6260039|2048|73759648|820|30055|

PASS testnet parity 32/32 CDWRADZ5GGCILLI7J2UVYNFYIYLMVY4ZZ5C3R5EUOCVLMBJ3IPPRTGD4 2026-12-15T08:40:41.579Z

The [three confirmed submissions](testnet-proof.md) budgeted 1,983,226 to 14,199,219 instructions for 30 to 347 moves. No full leaderboard eviction was tested.

The [first testnet badge mint](testnet-proof.md#black-hole-survivor) used a signed submit_run instruction budget of 11,076,904 for 257 moves including the NFT call. This does not measure a 2,048-move mint.

## Earlier local Wasm benchmark

Measured on 2026-12-15 Beijing time with Stellar CLI 30.0.1, soroban-sdk 30.0.0 and host 30.0.1. No deployment, signatures, RPC simulation of an actual contract or network fee payment. The host ran the release Wasm locally, including VM execution. Native unit-test instruction counts are excluded.

### Local decision

The initial choice was a single transaction at 2,048 moves. In the initial simulate-only spike, release opt-level 3 used 80,927,955 instructions and z used 71,287,548 at the cap. Those runs used an earlier tuning pass. The cheaper z profile with LTO, one codegen unit, overflow checks and symbol stripping is the committed choice.

Final build SHA-256 `f9032c665298e3515ddc4b63d9f2daca442db239b865624027f88c2fac234a5e`, 15,985 bytes. A width-24 beam search generated a legal path for seed 77 in Supernova. The following calls replay prefixes of that same path. CPU counts are modeled instructions. Disk reads and writes are bytes, with two in-memory entries accessed per call. The fee column is the local SDK estimate in stroops with its static schedule. The XDR column measures an unsigned simulate envelope without Soroban transaction data, footprint or signatures, using placeholder bytes of the same length. It is a lower bound on a final transaction.

|Moves|CPU|RAM bytes|Disk read|Write|XDR bytes|Local fee|
|---:|---:|---:|---:|---:|---:|---:|
|100|3,476,287|1,235,408|0|0|220|2,434|
|300|10,089,193|1,235,408|0|0|268|7,063|
|600|20,126,866|1,235,408|0|0|344|14,089|
|1,000|33,816,295|1,235,408|0|0|444|23,672|
|2,048|70,833,436|1,235,408|0|0|704|49,584|

Using 100 to 1,000 moves gives 33,711 instructions per additional move and projects 69,145,549 at 2,048. The measured endpoint slope over 100 to 2,048 is 34,578. Dense boards and different move sequences can change cost.

Two additional local `submit_run` invocations on fresh 2,048-move runs, with mocked authorization, used 72,364,101 and 72,692,208 instructions, 1,266,459 and 1,270,802 memory bytes, eight in-memory reads, zero disk read bytes, five writes totaling 1,460 bytes and 532 event bytes each. Local fee estimates including rent were 9,216,649 and 2,269,255 stroops. Both returned the simulated result. This sample excludes a full leaderboard eviction and external badge calls.

## Reproduce from the root

Set STELLAR_CONFIG_HOME as in AGENTS.md. Run `stellar contract build`, then `cargo test --locked meter -- --ignored --nocapture --test-threads=1` and `node tools/size.mjs`. Rebuild first so the two ignored Wasm tests load current code.

PASS testnet parity 32/32 CDWRADZ5GGCILLI7J2UVYNFYIYLMVY4ZZ5C3R5EUOCVLMBJ3IPPRTGD4 2026-12-15T08:42:41.863Z
