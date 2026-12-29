# Testnet evidence

CDWRADZ5GGCILLI7J2UVYNFYIYLMVY4ZZ5C3R5EUOCVLMBJ3IPPRTGD4

- 2026-12-15T08:36:23.000Z deploy [28a976ce08f6e01dd235fe31e5419e762be3e85597264de0e392db27263b49ee](https://stellar.expert/explorer/testnet/tx/28a976ce08f6e01dd235fe31e5419e762be3e85597264de0e392db27263b49ee)

- 2026-12-15T08:36:33.000Z start_run [9f006e217465cd72eea29b32c97e07ccf92c921c5d5a291f8acfd0a16b291554](https://stellar.expert/explorer/testnet/tx/9f006e217465cd72eea29b32c97e07ccf92c921c5d5a291f8acfd0a16b291554)

- 2026-12-15T08:37:03.000Z submit_run [3d893469a0cba874bd703b01b087532d503b62ecda2eee271b702b9b3a3eb1df](https://stellar.expert/explorer/testnet/tx/3d893469a0cba874bd703b01b087532d503b62ecda2eee271b702b9b3a3eb1df)

- 2026-12-15T08:37:18.000Z start_run [8e8163881a28f3461150d556305945e4526bd5d700c9f2814fb118b20cbf86e6](https://stellar.expert/explorer/testnet/tx/8e8163881a28f3461150d556305945e4526bd5d700c9f2814fb118b20cbf86e6)

- 2026-12-15T08:38:03.000Z submit_run [f156005116c75d887350e65fe1f7cfc98d3dfe8e50b8ab31d72e107e577c575b](https://stellar.expert/explorer/testnet/tx/f156005116c75d887350e65fe1f7cfc98d3dfe8e50b8ab31d72e107e577c575b)

- 2026-12-15T08:40:18.000Z start_run [1d085156bf912d79a81836f78f91c210092874509b73342b38b1c5d13ab1ecd2](https://stellar.expert/explorer/testnet/tx/1d085156bf912d79a81836f78f91c210092874509b73342b38b1c5d13ab1ecd2)

- 2026-12-15T08:42:08.000Z submit_run [2691b7d9e54b76af3e7740cc7f04fd53f2d13ef51f6f1751597de95fd9dcd140](https://stellar.expert/explorer/testnet/tx/2691b7d9e54b76af3e7740cc7f04fd53f2d13ef51f6f1751597de95fd9dcd140)

PASS testnet parity 32/32 CDWRADZ5GGCILLI7J2UVYNFYIYLMVY4ZZ5C3R5EUOCVLMBJ3IPPRTGD4 2026-12-15T08:42:41.863Z


## Black Hole Survivor

Release checks passed on 2026-12-15. The testnet parity check matched 32 of 32 randomly generated runs. RPC reads confirmed the game binding, award #0, achievement metadata and current owner. The Rust suite passed 26 tests plus two separately run Wasm metering tests.

[Orbit Merge Black Hole (OMBH)](https://stellar.expert/explorer/testnet/contract/CD5FWVEVE6BYQAVDDZCYCEFTSHHU2UYOA57OIHEQS6APQUIGNJVR6VVF) · `CD5FWVEVE6BYQAVDDZCYCEFTSHHU2UYOA57OIHEQS6APQUIGNJVR6VVF`

The core-v1 game was not replaced. The badge Wasm SHA-256 is `06b730f4e168e2ce4ace116d9d98d5df75d3f9f5a1f1e4b07bf0b1658acf32ed`. All five transactions returned SUCCESS. Their signed envelope hashes and target contracts were checked against the testnet RPC.

|2026-12-15 UTC|Ledger|Action and transaction|
|---|---:|---|
|09:35:18|6260733|[Deploy badge · 971dd6b5b5ca6103e10c4e5a037cfd240e922f87a5ee0832d9d871a31d977376](https://stellar.expert/explorer/testnet/tx/971dd6b5b5ca6103e10c4e5a037cfd240e922f87a5ee0832d9d871a31d977376)|
|09:35:48|6260739|[Bind once · 9c81b8cbe3ab05114c59995096f5382f308cac90b1c9de5560864cc09ac03ea7](https://stellar.expert/explorer/testnet/tx/9c81b8cbe3ab05114c59995096f5382f308cac90b1c9de5560864cc09ac03ea7)|
|09:36:13|6260744|[Start run · 2a5544e65bf7c6916eda2688d6a609cea1f0b147cad2667f97ede3074134a46b](https://stellar.expert/explorer/testnet/tx/2a5544e65bf7c6916eda2688d6a609cea1f0b147cad2667f97ede3074134a46b)|
|09:37:43|6260762|[Submit and mint #0 · fbb9347442463c626e76c27c46e624aac5216918a8a649ec72d18225eec31eb0](https://stellar.expert/explorer/testnet/tx/fbb9347442463c626e76c27c46e624aac5216918a8a649ec72d18225eec31eb0)|
|09:38:18|6260769|[Transfer #0 · 9beb9bd82fb2d00c14460803c71487969d4bc653da6c957abd67246a907aa0a8](https://stellar.expert/explorer/testnet/tx/9beb9bd82fb2d00c14460803c71487969d4bc653da6c957abd67246a907aa0a8)|

The start receipt supplied game seed `2662142702200687065` and Solar Wind (2) for UTC day 20802. Reproduce the search with `node tools/solve.mjs 2662142702200687065 2`. A width-40 beam search reached 512 in 257 legal moves and banked 4,840 points. Both the preflight simulation and a replay of the actual signed moves matched the full result. The submission budget was 11,076,904 instructions. RunSubmitted, BlackHole and NFT mint events occurred in the same transaction. A verified run does not establish human play.

- Original player and first owner of token 0 was `GDZUMS7QQZ2LTNMZZP6D66H2GT7TVOVSCUFWJZ44QYGAJXUBY27IQ5FJ`.
- After transfer, owner_of(0) returned `GBQUUVWBDWYEZLRDN3WWN67KFZY7HXUD2CC2LSXDIADGBO24FGW42JQZ`.
- The sender's collection was empty. The recipient's collection contained #0 with the original player, day 20802, score 4840, modifier 2, 257 moves and minimum tile 512. The game receipt reported an exact maximum of 512.
- [Live owner and achievement](https://mumuap.github.io/orbit-merge/?badge=0) · [Collection screenshot](badge.png). Ownership may change again. The original player's daily award stays recorded.

## Built-in wallet

On December 15, 2026 a fresh Edge profile with extensions disabled opened the standalone game. The browser generated a local test wallet (GDAUQ…ZLC7). Horizon returned 404 for the new public address, then Friendbot returned 200. Automated keyboard input played Solar Wind on the live testnet. The result screen showed 168 points, 28 moves, best tile 32 and rank 4 at settlement.

- [start_run · 7618d910eeff569d948713d5e4ba54e5b8ff20990ae87a5601fb5fd67e280459](https://stellar.expert/explorer/testnet/tx/7618d910eeff569d948713d5e4ba54e5b8ff20990ae87a5601fb5fd67e280459)
- [submit_run · da472c31f38b815feed7cd0efe6ff7200ad5dc33adae6c6640aabb8fee6294da](https://stellar.expert/explorer/testnet/tx/da472c31f38b815feed7cd0efe6ff7200ad5dc33adae6c6640aabb8fee6294da)

Both receipts returned SUCCESS. The start closed at 08:54:38 UTC in ledger 6260245 and the submission at 08:55:08 UTC in ledger 6260251. We recomputed both transaction hashes, checked the contract and common player address, then replayed the signed move bytes from the confirmed seed. All result fields and board cells matched. [Browser result](wallet-result.png)

## CLI receipt checks

All seven returned SUCCESS. The signed envelopes hashed to the listed IDs on the testnet passphrase. Replaying the submitted directions with the confirmed seeds in TypeScript reproduced all three contract results, including every board cell. These were scripted games on UTC day 20802 (Solar Wind).

|Player|Moves|Outcome|Final score|Best tile|Signed bytes|Submission instruction budget|
|---|---:|---|---:|---:|---:|---:|
|Alice|30|Bank|188|32|968|1,983,226|
|Bob|82|Collapse|288|32|1,000|4,077,019|
|Carol|347|Collapse|2,276|256|1,128|14,199,219|

All three confirmed seeds differed from their preflight predictions and matched the saved replays. A transient 502 while reading Bob's replay required a read-only recovery. His active fields below come from the confirmed start receipt. No transaction was repeated.

## Start predictions, confirmed runs, board and replay snapshots

```json
[
  {
    "at": "2026-12-15T08:37:04.938Z",
    "prediction": "{\"day\":20802,\"modifier\":2,\"seed\":1650443891789162342,\"start_ts\":1797323783}",
    "active": "{\"day\":20802,\"modifier\":2,\"seed\":4059346698861547899,\"start_ts\":1797323793}",
    "r": {
      "bh_reached": false,
      "board": [
        5,
        3,
        2,
        1,
        4,
        2,
        0,
        0,
        1,
        0,
        0,
        0,
        2,
        0,
        0,
        1
      ],
      "final_score": 188,
      "game_over": false,
      "max_tile": 32,
      "moves": 30,
      "score": 188
    },
    "board": "[{\"bh\":false,\"collapsed\":false,\"final_score\":188,\"max_tile\":32,\"moves\":30,\"player\":\"GDZUMS7QQZ2LTNMZZP6D66H2GT7TVOVSCUFWJZ44QYGAJXUBY27IQ5FJ\"}]",
    "replay": "{\"modifier\":2,\"move_count\":30,\"packed\":\"cbc03b3f0c330f0d\",\"seed\":4059346698861547899}"
  },
  {
    "at": "2026-12-15T08:40:00.500Z",
    "prediction": "{\"day\":20802,\"modifier\":2,\"seed\":4616430917880945027,\"start_ts\":1797323828}",
    "active": "{\"day\":20802,\"modifier\":2,\"seed\":\"16864042313734799101\",\"start_ts\":\"1797323838\"}",
    "r": {
      "bh_reached": false,
      "board": [
        5,
        2,
        1,
        4,
        3,
        5,
        4,
        2,
        5,
        4,
        3,
        1,
        4,
        3,
        1,
        2
      ],
      "final_score": 288,
      "game_over": true,
      "max_tile": 32,
      "moves": 82,
      "score": 576
    },
    "board": "[{\"bh\":false,\"collapsed\":true,\"final_score\":288,\"max_tile\":32,\"moves\":82,\"player\":\"GBQUUVWBDWYEZLRDN3WWN67KFZY7HXUD2CC2LSXDIADGBO24FGW42JQZ\"},{\"bh\":false,\"collapsed\":false,\"final_score\":188,\"max_tile\":32,\"moves\":30,\"player\":\"GDZUMS7QQZ2LTNMZZP6D66H2GT7TVOVSCUFWJZ44QYGAJXUBY27IQ5FJ\"}]",
    "replay": "{\"modifier\":2,\"move_count\":82,\"packed\":\"3fffff3f3fff3ff73ddf40fff3fdfccf7dfc0cff0f\",\"seed\":16864042313734799101}"
  },
  {
    "at": "2026-12-15T08:42:09.625Z",
    "prediction": "{\"day\":20802,\"modifier\":2,\"seed\":175290692677054154,\"start_ts\":1797324003}",
    "active": "{\"day\":20802,\"modifier\":2,\"seed\":10876306432496838207,\"start_ts\":1797324018}",
    "r": {
      "bh_reached": false,
      "board": [
        3,
        8,
        7,
        4,
        1,
        7,
        5,
        1,
        7,
        6,
        4,
        2,
        3,
        4,
        3,
        1
      ],
      "final_score": 2276,
      "game_over": true,
      "max_tile": 256,
      "moves": 347,
      "score": 4552
    },
    "board": "[{\"bh\":false,\"collapsed\":true,\"final_score\":2276,\"max_tile\":256,\"moves\":347,\"player\":\"GDKXGEF5K5LBU4NEB5IZ22DSKLZJAVM2XJ4CEPC6LXV4VXPL22UHYPHK\"},{\"bh\":false,\"collapsed\":true,\"final_score\":288,\"max_tile\":32,\"moves\":82,\"player\":\"GBQUUVWBDWYEZLRDN3WWN67KFZY7HXUD2CC2LSXDIADGBO24FGW42JQZ\"},{\"bh\":false,\"collapsed\":false,\"final_score\":188,\"max_tile\":32,\"moves\":30,\"player\":\"GDZUMS7QQZ2LTNMZZP6D66H2GT7TVOVSCUFWJZ44QYGAJXUBY27IQ5FJ\"}]",
    "replay": "{\"modifier\":2,\"move_count\":347,\"packed\":\"6cc343f083d303f0cfcc4f1c3f4cc0f323cf3cc30c33cfeccc3f37ffc4301f0b40c0304ff3ffcd7c3ccfff711cffbf030f0cfe7fcccecbc20002fe0eefe032c00cc03c0c030c0cff0c330c103f010cb783fce2bcb8d000\",\"seed\":10876306432496838207}"
  }
]
```

## Round 3 browser regression

On 2026-12-29 UTC, a local Edge build read the public day 20802 badge replay. Local replay, read-only testnet simulation and the leaderboard agreed on 4,840 points, tile 512, 257 moves and no collapse. Removing the move bytes returned contract error 3. Rotating the last move produced 3,836 points in simulation. Neither tamper probe sent a transaction.

One automated short ranked smoke test used a fresh built-in testnet wallet. Friendbot funded it. The [start_run](https://stellar.expert/explorer/testnet/tx/a66b5c8d65f805d665a57bfac614b0b81d96357d2e54304960dee6e33074af4b) and [submit_run](https://stellar.expert/explorer/testnet/tx/d7545e9b3d505266f5f30b898ac09dbe0e23dbc0046d78056331fd520e4e96e1) transactions succeeded. The copied query was reopened on the local build. All three sources agreed on 20 points, tile 8, six moves and no collapse. The row may be displaced.

```sh
node tools/inspect-run.mjs 20816 GBLWIRCJLUQV2YEEGVI764FFGL6JZCZ46U27QI5NMZ3RWC3G6N6OD4OJ
```
