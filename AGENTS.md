# Orbit Merge development

## How to run

**Run `cargo test --locked` from a fresh clone. Badge integration tests build their own Wasm once per process.** Install the Rust target with `rustup target add wasm32v1-none` and ensure Stellar CLI 30 is on PATH. No separate badge build or deployment is needed.

Open docs/index.html for offline play. The Git repository root is the working directory. Use PowerShell on Windows.

```powershell
$env:NPM_CONFIG_CACHE = [IO.Path]::GetFullPath("$PWD\..\orbit-merge-private\npm-cache")
$env:STELLAR_CONFIG_HOME = [IO.Path]::GetFullPath("$PWD\..\orbit-merge-private\stellar-config")
npm.cmd ci
npm.cmd run dev
```

Use Node 24, Rust with wasm32v1-none, Stellar CLI 30 and Edge or Chrome. CHROME_PATH optionally selects the browser. Run npm.cmd run build for docs/index.html and npm.cmd run selftest for local checks. Use stellar contract build followed by cargo test --locked meter -- --ignored --nocapture for release Wasm tests.

Change Rust and TS rules together. Regenerate the vectors with cargo test export_vectors, run npm.cmd run tune, rebuild and verify. Do not commit CLI configuration, credentials, machine-specific logs or test snapshots.

Only after separate explicit authorization for testnet writes, verify limits and existing funded CLI identities omdeployer, alice, bob and carol. The opt-in command is `node scripts/deploy.mjs --deploy-and-prove-testnet`. It can sign and send testnet transactions. Review each receipt, preserve partial deployment records and never rerun blindly. Public identifiers belong in deployments/testnet.json. Live read-only parity uses node tools/verify-chain.mjs. Publishing, pushing, tagging and extras require separate approval.
