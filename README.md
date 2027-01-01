# Orbit Merge

[Play online](https://mumuap.github.io/orbit-merge/) · [GitHub repository](https://github.com/mumuAP/orbit-merge)

Slide stars toward a 512 Black Hole in a daily cosmic puzzle. Bank your score or risk losing half on collapse.

Orbit Merge is for casual puzzle players who want a quick daily brain break in the browser and a simple way to challenge friends, and for anyone curious about trying Stellar without installing a wallet.

## Who it's for

Casual players can take a daily puzzle break and decide when to bank their score. Game developers can inspect how a leaderboard checks a whole run from its moves.

## 30-Second Judge Quick Reference

| Check | Where to go |
| --- | --- |
| Live Demo | [Play Orbit Merge](https://mumuap.github.io/orbit-merge/) → **Play today’s orbit** |
| Watch a verified run | In this branch’s [standalone build](docs/index.html), choose **Watch a verified run**. Compare the local engine, read-only contract simulation and leaderboard. Try clearing the move bytes. No funding or signature is needed. |
| Demo Video | [Watch the updated demo video](https://mumuap.github.io/orbit-merge/demo-v2.mp4) · [Earlier demo video](https://mumuap.github.io/orbit-merge/demo.mp4) |
| Soroban Testnet Contract | [`CDWRADZ5GGCILLI7J2UVYNFYIYLMVY4ZZ5C3R5EUOCVLMBJ3IPPRTGD4`](https://stellar.expert/explorer/testnet/contract/CDWRADZ5GGCILLI7J2UVYNFYIYLMVY4ZZ5C3R5EUOCVLMBJ3IPPRTGD4) |
| Black Hole Survivor NFT · Badge #0 | [Mint transaction](https://stellar.expert/explorer/testnet/tx/fbb9347442463c626e76c27c46e624aac5216918a8a649ec72d18225eec31eb0) · [Current owner and achievement](https://mumuap.github.io/orbit-merge/?badge=0) |
| Local Verification | `cargo test --locked` · 26 passed, 2 optional metering tests skipped |
| Live Chain Verification | After `npm ci`, run `node tools/verify-chain.mjs` · **32/32** replays matched on 2026-12-29 UTC |

If today is empty, the leaderboard searches the previous 30 UTC days in batches of three. Select a player for stats or replay a top-ten run. Shared links identify a day and player, so a better run can replace a replay. The profile shows a zero current streak after a missed day. Mock mode uses local simulation and synthetic profile values.

**Wallet Status** — Use the built-in one-click disposable testnet wallet. [End-to-end testing](docs/testnet-proof.md#built-in-wallet) confirmed automatic Friendbot funding, ranked play and settlement. The optional [Varial (Freighter)](https://stellar.org/blog/foundation-news/freighter-is-now-varial) flow has not been tested end to end. Testnet only. Never send real funds.

## How to run

**From a fresh clone, run `cargo test --locked` at the repository root. The first badge test automatically builds the NFT Wasm.**

Install Rust with the `wasm32v1-none` target (`rustup target add wasm32v1-none`) and put Stellar CLI 30 on PATH. This local test needs no Node.js, wallet or testnet account. For browser checks, install Node.js 24 and Edge or Chrome, then run `npm ci` followed by `npm run selftest`.

## Demo

**Testnet demo, no real value.** [Open the standalone HTML](docs/index.html) locally or double-click `Play.cmd` on Windows. Download the HTML before opening it from a source viewer. All art and fonts are embedded. No account, server or network is needed for practice. The testnet contract is live. Ranked play works without an extension.

### Play ranked without installing a wallet

Open the game online and choose **Play today’s orbit**. The browser creates a disposable Stellar testnet keypair on first use, saves it in localStorage and on starting ranked play requests free test XLM from Friendbot when the account is missing. The first start waits for funding. If funding fails, select ranked play again to retry with the same address. Offline practice works independently. Reconnect and reload after an offline start.

The home screen shows a shortened public address. **Copy address** copies the full public address. **Reset wallet** asks for confirmation before replacing the key permanently. Finish any ranked run first. To use an existing funded testnet account instead, select **Varial (Freighter)** and approve the connection when starting ranked play. Switching providers preserves the built-in wallet.

![Orbit Merge home](docs/home.png)

![A local 512 run](docs/black-hole.png)

[Mobile play screenshot](docs/mobile-play.png)

## Practice challenges

After banking a practice run, copy a challenge link to share its seed, modifier and self-reported target. This never enters the ranked board. Finish an existing save before opening a challenge. Local file and localhost builds copy links to the public Pages URL. They require a published version with these routes.

## How to play

Choose Practice and a modifier. Optionally type an unsigned 64-bit seed. Arrow keys, WASD, on-screen arrows and swipes slide the whole grid. Equal tiles merge once per turn, awarding their new value. Each legal turn spawns another tile. The first 512 adds 500 points. You can bank after one move. A blocked board halves the entire score, even the bonus. The cap is 2,048 moves. Practice has undo until the run ends. Reopen Practice in the same browser to resume or explicitly abandon your saved run.

The UTC day selects a rule from SHA-256 of the domain and big-endian day number. Clear Skies spawns a 4 with 10% probability. Nebula raises it to 18%. Solar Wind adds an extra spawn every 24 turns if space permits. Supernova removes the smallest tile every 96 turns, breaking ties in reading order. Use the language control for English or Chinese. The question mark opens the guide. Shift+D opens the run log during play, leaving lowercase D free for moving right.

## Why Stellar

A score alone cannot show how someone played. The Soroban contract accepts packed directions, reconstructs the grid from its stored seed, rejects impossible moves and computes the score. Anyone can replay a top-ten entry with the read-only simulate method. There is no score server or zero-knowledge prover. A verified ranked run reaching 512 qualifies for a transferable Black Hole Survivor NFT on Stellar testnet.

### Black Hole Survivor

[Inspect badge #0](https://mumuap.github.io/orbit-merge/?badge=0) or open **My Badges** to see the current wallet’s collection. On phones use the menu. The star on the leaderboard marks a badge earned for that UTC day. The results screen checks the game receipt even when the token ID is zero. Practice and mock games issue nothing.

The game checks the highest tile during replay. At 512 or higher, it records the score first, then calls the badge contract. Only the game can mint. Repeated wins by the same address on the same UTC start day return the original ID, including after a transfer. A rejected mint leaves the score and replay intact. The badge proves the contract verified a run. It cannot prove human play or that the current holder played it.

The badge uses OpenZeppelin [stellar-tokens 0.8.0](https://docs.rs/stellar-tokens/0.8.0/stellar_tokens/non_fungible/index.html) with Enumerable and SDK 28. The SDK 30 game uses its original one-time hook. The NFT stores the original player, day, final score, moves, modifier and the verified 512 threshold. The exact peak tile is in the game receipt because the existing hook does not pass it. Transfers use the contract's authorized `transfer(from, to, token_id)` method. The gallery is read-only.

See the [integration notes](docs/INTEGRATION.md) and [testnet lifetime checks](docs/OPERATIONS.md).

## Architecture

```text
Keyboard / touch -> TypeScript engine -> local save -> practice result
                          |
                      2 bits/move
                          v
Built-in / Varial (Freighter) -> simulate submit_run -> compare every field -> sign on testnet
                          |
             Soroban Rust fixed-array replay
                          |
           daily top ten + replay bytes + stats
                          |
              optional OMBH mint at 512+
```

The real adapter is gated by a public contract ID. The separate `?mock=1` tab-local simulation exercises ranked UI with a fixed seed and no wallet. It creates no public record. `?seed=77&mod=3` starts deterministic practice if the save slot is empty.

## Contract IDs and testnet transactions

[Orbit Merge on Stellar testnet](https://stellar.expert/explorer/testnet/contract/CDWRADZ5GGCILLI7J2UVYNFYIYLMVY4ZZ5C3R5EUOCVLMBJ3IPPRTGD4) · `CDWRADZ5GGCILLI7J2UVYNFYIYLMVY4ZZ5C3R5EUOCVLMBJ3IPPRTGD4`

[Orbit Merge Black Hole (OMBH)](https://stellar.expert/explorer/testnet/contract/CD5FWVEVE6BYQAVDDZCYCEFTSHHU2UYOA57OIHEQS6APQUIGNJVR6VVF) · `CD5FWVEVE6BYQAVDDZCYCEFTSHHU2UYOA57OIHEQS6APQUIGNJVR6VVF`

The original game address remains active. A scripted Solar Wind run earned #0 in 257 moves with 4,840 points. [Full badge proof](docs/testnet-proof.md#black-hole-survivor)

- [Submit and mint #0 · fbb9347442463c626e76c27c46e624aac5216918a8a649ec72d18225eec31eb0](https://stellar.expert/explorer/testnet/tx/fbb9347442463c626e76c27c46e624aac5216918a8a649ec72d18225eec31eb0)
- [Transfer #0 · 9beb9bd82fb2d00c14460803c71487969d4bc653da6c957abd67246a907aa0a8](https://stellar.expert/explorer/testnet/tx/9beb9bd82fb2d00c14460803c71487969d4bc653da6c957abd67246a907aa0a8)

A browser run with the built-in wallet banked 168 points after 28 moves. [Browser test evidence](docs/testnet-proof.md#built-in-wallet) · [Result screenshot](docs/wallet-result.png)

- [start_run · 7618d910eeff569d948713d5e4ba54e5b8ff20990ae87a5601fb5fd67e280459](https://stellar.expert/explorer/testnet/tx/7618d910eeff569d948713d5e4ba54e5b8ff20990ae87a5601fb5fd67e280459)
- [submit_run · da472c31f38b815feed7cd0efe6ff7200ad5dc33adae6c6640aabb8fee6294da](https://stellar.expert/explorer/testnet/tx/da472c31f38b815feed7cd0efe6ff7200ad5dc33adae6c6640aabb8fee6294da)

Three additional CLI runs were verified on December 15, 2026. [Public configuration](deployments/testnet.json) · [Receipts, leaderboard and replays](docs/testnet-proof.md)

- 2026-12-15T08:36:23.000Z deploy [28a976ce08f6e01dd235fe31e5419e762be3e85597264de0e392db27263b49ee](https://stellar.expert/explorer/testnet/tx/28a976ce08f6e01dd235fe31e5419e762be3e85597264de0e392db27263b49ee)
- 2026-12-15T08:36:33.000Z start_run [9f006e217465cd72eea29b32c97e07ccf92c921c5d5a291f8acfd0a16b291554](https://stellar.expert/explorer/testnet/tx/9f006e217465cd72eea29b32c97e07ccf92c921c5d5a291f8acfd0a16b291554)
- 2026-12-15T08:37:03.000Z submit_run [3d893469a0cba874bd703b01b087532d503b62ecda2eee271b702b9b3a3eb1df](https://stellar.expert/explorer/testnet/tx/3d893469a0cba874bd703b01b087532d503b62ecda2eee271b702b9b3a3eb1df)
- 2026-12-15T08:37:18.000Z start_run [8e8163881a28f3461150d556305945e4526bd5d700c9f2814fb118b20cbf86e6](https://stellar.expert/explorer/testnet/tx/8e8163881a28f3461150d556305945e4526bd5d700c9f2814fb118b20cbf86e6)
- 2026-12-15T08:38:03.000Z submit_run [f156005116c75d887350e65fe1f7cfc98d3dfe8e50b8ab31d72e107e577c575b](https://stellar.expert/explorer/testnet/tx/f156005116c75d887350e65fe1f7cfc98d3dfe8e50b8ab31d72e107e577c575b)
- 2026-12-15T08:40:18.000Z start_run [1d085156bf912d79a81836f78f91c210092874509b73342b38b1c5d13ab1ecd2](https://stellar.expert/explorer/testnet/tx/1d085156bf912d79a81836f78f91c210092874509b73342b38b1c5d13ab1ecd2)
- 2026-12-15T08:42:08.000Z submit_run [2691b7d9e54b76af3e7740cc7f04fd53f2d13ef51f6f1751597de95fd9dcd140](https://stellar.expert/explorer/testnet/tx/2691b7d9e54b76af3e7740cc7f04fd53f2d13ef51f6f1751597de95fd9dcd140)

## Resource budget

Testnet simulateTransaction returned a maximum replay budget of 76,419,132 instructions across 15 simulations up to 2,048 moves. That is 19.10% of the live 400M limit. Keep one transaction below the 40% threshold. The largest signed submit_run in these three games budgeted 14,199,219 instructions for 347 moves. A full 2,048-move submission has only been tested locally. [Live measurements and reproduction](docs/RESOURCE_BUDGET.md).

## Fairness and honesty

The contract draws a per-run seed from env.prng at start. It becomes readable afterward. All three simulated start seeds differed from the confirmed ones. The leaderboard verifies runs, not human players. Each run draws a fresh seed, so luck affects scores. Moves and turn numbers mix into SplitMix64 to prevent a fixed spawn list. Anyone who knows their seed can still search ahead. Five starts per player per UTC day, one active run, a two-hour expiry and a four-moves-per-second average ceiling limit instant submissions. Players can use multiple addresses.

Collapse penalty: the contract halves the score only when the submitted moves end on a blocked board. It verifies the moves it receives and cannot see moves a player made locally but did not submit, so a player using a modified client could submit the moves up to the step before collapse and keep the full score. The official interface always submits the collapsed run, so players using it are halved. Ranked scores are therefore verified legal play, not proof that the collapse risk was unavoidable.

Local 512 rates in percent follow. Each mode used 1,000 seeds per bot and 120 for depth-two exact-seed expectimax. No human trials are implied.

|Bot|Clear|Nebula|Wind|Supernova|
|---|---:|---:|---:|---:|
|Random|0.1|0|0|0|
|Corner|2.5|2.1|2.8|2.4|
|Greedy|14.2|14.8|11.6|18.8|
|Smart|25.2|23.7|21.9|28.0|
|Solver|100|100|100|100|

One random Clear Skies run hit 512, missing the exact zero target. A rare lucky sequence is possible. A solver earned the first badge. Valid moves do not prove human play. Smart median run lengths were 271–300 moves and the score p90/p10 ratio was 3.90–3.96 across modes. Banking on 512 beat both waiting for collapse and stopping at 40 in every mode. Tuning used these same seeds, so these estimates describe this benchmark. [All policies and distributions](docs/TUNING.md).

## Testing

The Rust suite includes 26 regular tests, 15 covering badge integration. The tests share one local build of the current badge source per test process. The game host loads the actual Wasm from `target/badge-tests/`. `npm run selftest` runs the same Rust suite, three profile logic tests, strict TS and constant checks, 48 full vectors, five day seeds, quick tuning, the standalone build and offline browser tests. A locally installed Edge or Chrome is required. Set CHROME_PATH for another executable. `npm run uitest` reruns browser tests against the build. `npm run tune` regenerates the full study. The two additional Wasm tests require the release build, see the budget report.

Passed 32/32 on testnet. `node tools/verify-chain.mjs` compares 32 full results through testnet RPC simulation. It also checks the badge binding, first award, metadata and owner on testnet.

## How to run locally

For source development use Node 24.16, npm, Rust 1.100.1 with wasm32v1-none, the MSVC linker on Windows and Stellar CLI 30.0.1. See [setup](AGENTS.md) for NPM_CONFIG_CACHE and STELLAR_CONFIG_HOME. No secret environment variables are required. Run `npm ci` then `npm run dev`. Run `npm run build` for the portable HTML. Use `stellar contract build` for the contract.

## Security

Player actions require authorization. The constructor records the initial admin, whose only privileged operation is setting the optional badge address once. The hook is bound to OMBH and runs after recording the score. Replay is the sole source of score. The client compares every simulated result field before requesting a submission signature. The built-in key is stored unencrypted in this browser. Scripts on the same origin can read localStorage. Use only a trusted copy on an isolated origin. Never send real funds or reuse this key on mainnet. The app signs locally with the testnet passphrase. It never displays or uploads the private key. Funding lookups use the public address. Clearing site data or resetting the wallet can permanently remove access. Local storage can be changed or cleared. Keep the same browser and file location for continuity.

## License

[MIT](LICENSE), 2026 mumuAP. Orbitron and Space Grotesk are distributed under the SIL Open Font License, embedded with their notices in the HTML.

## Known limitations

The [round 3 regression](docs/testnet-proof.md#round-3-browser-regression) used the local build. The updated demo video (demo-v2.mp4) shows the round 3 features. Replay verification needs a reachable testnet RPC and a retained top-ten log. Testnet data can expire. Practice challenges carry unverified targets. Sound effects are optional and start muted. The [CI example](ci/github-actions-ci.yml) is inactive.

## What is next

Test the optional Varial (Freighter) flow end to end. Add wallet-assisted transfers and longer leaderboard history.
