# Integrating verified replays

Run `npm ci` under Node 24, then try the public badge proof while retained.

```sh
node tools/inspect-run.mjs 20802 GDZUMS7QQZ2LTNMZZP6D66H2GT7TVOVSCUFWJZ44QYGAJXUBY27IQ5FJ
```

The script uses the testnet IDs in [the deployment](../deployments/testnet.json). It calls simulateTransaction with a dummy public source, compares the entire local result with the simulated result and checks every corresponding board field. No account funding or transaction submission is involved.

## Read surface

| Game calls | Meaning |
|---|---|
| today(), day_seed(day), day_modifier(day), params() | UTC day number since Unix epoch, daily seed, rule index and constants |
| get_board(day), get_replay(day, player) | Up to ten entries and an optional recording with seed (u64), modifier, move_count and packed bytes |
| simulate(seed, modifier, move_count, packed) | Raw and final scores, max_tile, moves, game_over, bh_reached and board |
| get_active_run(player), get_attempts(day, player) | Optional pending run and attempt count |
| get_stats(player), milestones(player) | Lifetime counters while retained. Bits 0–3 mean first run, 256, black hole and three consecutive days. Treat a streak as zero if last_day predates yesterday. |
| badge_of(player, day) | Optional earned token ID, including zero. Ownership may change. |

Use u32 for day, modifier, counts and token IDs. Encode players as Stellar addresses. Badge reads include game(), achievement(id), owner_of(id) and collection(owner, offset). Check [storage lifetime](OPERATIONS.md) before depending on old records.

## Wire format and errors

Pack 1–2048 directions into ceil(count / 4) bytes, two bits per direction starting at the least significant pair. Up, right, down and left map to 0, 1, 2, 3. Those four moves encode as 0xe4. Unused high bits must be zero. Keep seeds as BigInt.

Game errors 1–4 mean illegal move, game over, bad encoding and bad length. Errors 5–9 mean too fast, no active run, run already active, expired and attempts exhausted. Errors 10–12 mean already configured, unauthorized admin operation and invalid modifier. Transport failures cannot verify a run.

## Adapt to another deterministic game

1. Specify board order, integer widths, overflow rules, random draws, legal inputs, terminal states and score rounding. Keep cosmetics outside the state transition.
2. Bind a ranked seed and rules to a player on start. Cap moves and validate packed bytes before replay. Derive the score by replaying authenticated inputs on-chain.
3. Export Rust fixtures for edge cases and compare every state field in the browser implementation. Run `node tools/parity.mjs` and compare independent live simulations with `node tools/verify-chain.mjs`.
4. Preserve the move log for each retained row. Compare all three sources, fail closed on missing data, and measure worst-case simulation costs before allowing longer paths. Verification demonstrates rule compliance. Bots can also produce legal moves.
