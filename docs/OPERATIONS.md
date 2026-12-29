# Testnet evidence lifetime

Run `node tools/check-ttl.mjs` after `npm ci`. This reads public ledger entries only. The scan covers both contracts and their Wasm, the badge proof day’s current board, its retained move logs and profiles, badge #0 proof and owner keys, and the December 29 regression board, log and profile. It cannot recover evicted rows or predict testnet resets. Addresses are shortened in the table.

Use the live-through ledger as the reference. Five seconds per ledger is an estimate. Recheck before judging and well before the earliest estimate (January 14, 2027 UTC). Missing entries require investigation, possibly restoration. No renewal was performed. The commands below are separate **signed testnet writes** for an authorized operator with a locally configured identity. Rerun the check first, review the network limit, simulation and fee, and recheck after any extension.

Snapshot 2026-12-29T13:12:31.642Z ledger 6505258 · estimated at 5 seconds per ledger

| Entry | Live through | Remaining | Estimated expiry UTC |
|---|---:|---:|---|
| Game instance | 7023644 | 518386 | 2027-01-28T13:11:21.642Z |
| Game Wasm | 7023644 | 518386 | 2027-01-28T13:11:21.642Z |
| Badge instance | 6779162 | 273904 | 2027-01-14T09:37:51.642Z |
| Badge Wasm | 6779162 | 273904 | 2027-01-14T09:37:51.642Z |
| Board 20802 | 6779162 | 273904 | 2027-01-14T09:37:51.642Z |
| Log 20802 GDZUMS7Q | 6779162 | 273904 | 2027-01-14T09:37:51.642Z |
| Stats GDZUMS7Q | 6779162 | 273904 | 2027-01-14T09:37:51.642Z |
| Log 20802 GDKXGEF5 | 6778495 | 273237 | 2027-01-14T08:42:16.642Z |
| Stats GDKXGEF5 | 6778495 | 273237 | 2027-01-14T08:42:16.642Z |
| Log 20802 GBQUUVWB | 6778446 | 273188 | 2027-01-14T08:38:11.642Z |
| Stats GBQUUVWB | 6778446 | 273188 | 2027-01-14T08:38:11.642Z |
| Log 20802 GAI4L6QC | 6778981 | 273723 | 2027-01-14T09:22:46.642Z |
| Stats GAI4L6QC | 6778981 | 273723 | 2027-01-14T09:22:46.642Z |
| Log 20802 GDAUQ46X | 6778651 | 273393 | 2027-01-14T08:55:16.642Z |
| Stats GDAUQ46X | 6778651 | 273393 | 2027-01-14T08:55:16.642Z |
| Token 20802 GDZUMS7Q | 6779162 | 273904 | 2027-01-14T09:37:51.642Z |
| Record 0 | 6779162 | 273904 | 2027-01-14T09:37:51.642Z |
| Earned GDZUMS7Q 20802 | 6779162 | 273904 | 2027-01-14T09:37:51.642Z |
| Owner 0 | 6779169 | 273911 | 2027-01-14T09:38:26.642Z |
| Board 20816 | 7023644 | 518386 | 2027-01-28T13:11:21.642Z |
| Log 20816 GBLWIRCJ | 7023644 | 518386 | 2027-01-28T13:11:21.642Z |
| Stats GBLWIRCJ | 7023644 | 518386 | 2027-01-28T13:11:21.642Z |

Manual renewal examples for the rows above, in order. Review individually before signing.

```powershell
stellar contract extend --network testnet --source-account omdeployer --ledgers-to-extend 518400 --contract-id CDWRADZ5GGCILLI7J2UVYNFYIYLMVY4ZZ5C3R5EUOCVLMBJ3IPPRTGD4
stellar contract extend --network testnet --source-account omdeployer --ledgers-to-extend 518400 --wasm-hash f9032c665298e3515ddc4b63d9f2daca442db239b865624027f88c2fac234a5e
stellar contract extend --network testnet --source-account omdeployer --ledgers-to-extend 518400 --contract-id CD5FWVEVE6BYQAVDDZCYCEFTSHHU2UYOA57OIHEQS6APQUIGNJVR6VVF
stellar contract extend --network testnet --source-account omdeployer --ledgers-to-extend 518400 --wasm-hash 06b730f4e168e2ce4ace116d9d98d5df75d3f9f5a1f1e4b07bf0b1658acf32ed
stellar contract extend --network testnet --source-account omdeployer --ledgers-to-extend 518400 --contract-id CDWRADZ5GGCILLI7J2UVYNFYIYLMVY4ZZ5C3R5EUOCVLMBJ3IPPRTGD4 --durability persistent --key-xdr AAAAEAAAAAEAAAACAAAADwAAAAVCb2FyZAAAAAAAAAMAAFFC
stellar contract extend --network testnet --source-account omdeployer --ledgers-to-extend 518400 --contract-id CDWRADZ5GGCILLI7J2UVYNFYIYLMVY4ZZ5C3R5EUOCVLMBJ3IPPRTGD4 --durability persistent --key-xdr AAAAEAAAAAEAAAADAAAADwAAAANMb2cAAAAAAwAAUUIAAAASAAAAAAAAAADzRkvwhnS5tZnL/D94+jT/OrqyFQtk55yGDATegca+iA==
stellar contract extend --network testnet --source-account omdeployer --ledgers-to-extend 518400 --contract-id CDWRADZ5GGCILLI7J2UVYNFYIYLMVY4ZZ5C3R5EUOCVLMBJ3IPPRTGD4 --durability persistent --key-xdr AAAAEAAAAAEAAAACAAAADwAAAAVTdGF0cwAAAAAAABIAAAAAAAAAAPNGS/CGdLm1mcv8P3j6NP86urIVC2TnnIYMBN6Bxr6I
stellar contract extend --network testnet --source-account omdeployer --ledgers-to-extend 518400 --contract-id CDWRADZ5GGCILLI7J2UVYNFYIYLMVY4ZZ5C3R5EUOCVLMBJ3IPPRTGD4 --durability persistent --key-xdr AAAAEAAAAAEAAAADAAAADwAAAANMb2cAAAAAAwAAUUIAAAASAAAAAAAAAADVcxC9V1YacaQPUZ1oclLykFWaungiPF5d68rd69aofA==
stellar contract extend --network testnet --source-account omdeployer --ledgers-to-extend 518400 --contract-id CDWRADZ5GGCILLI7J2UVYNFYIYLMVY4ZZ5C3R5EUOCVLMBJ3IPPRTGD4 --durability persistent --key-xdr AAAAEAAAAAEAAAACAAAADwAAAAVTdGF0cwAAAAAAABIAAAAAAAAAANVzEL1XVhpxpA9RnWhyUvKQVZq6eCI8Xl3ryt3r1qh8
stellar contract extend --network testnet --source-account omdeployer --ledgers-to-extend 518400 --contract-id CDWRADZ5GGCILLI7J2UVYNFYIYLMVY4ZZ5C3R5EUOCVLMBJ3IPPRTGD4 --durability persistent --key-xdr AAAAEAAAAAEAAAADAAAADwAAAANMb2cAAAAAAwAAUUIAAAASAAAAAAAAAABhSlbBHbBMriNu7Wb76i5x896D0IWlyuNABmC7XCmtzQ==
stellar contract extend --network testnet --source-account omdeployer --ledgers-to-extend 518400 --contract-id CDWRADZ5GGCILLI7J2UVYNFYIYLMVY4ZZ5C3R5EUOCVLMBJ3IPPRTGD4 --durability persistent --key-xdr AAAAEAAAAAEAAAACAAAADwAAAAVTdGF0cwAAAAAAABIAAAAAAAAAAGFKVsEdsEyuI27tZvvqLnHz3oPQhaXK40AGYLtcKa3N
stellar contract extend --network testnet --source-account omdeployer --ledgers-to-extend 518400 --contract-id CDWRADZ5GGCILLI7J2UVYNFYIYLMVY4ZZ5C3R5EUOCVLMBJ3IPPRTGD4 --durability persistent --key-xdr AAAAEAAAAAEAAAADAAAADwAAAANMb2cAAAAAAwAAUUIAAAASAAAAAAAAAAARxfoCR+eibo122ybGuf00ulLi2+xpqnuFIgbeIxBZZQ==
stellar contract extend --network testnet --source-account omdeployer --ledgers-to-extend 518400 --contract-id CDWRADZ5GGCILLI7J2UVYNFYIYLMVY4ZZ5C3R5EUOCVLMBJ3IPPRTGD4 --durability persistent --key-xdr AAAAEAAAAAEAAAACAAAADwAAAAVTdGF0cwAAAAAAABIAAAAAAAAAABHF+gJH56JujXbbJsa5/TS6UuLb7Gmqe4UiBt4jEFll
stellar contract extend --network testnet --source-account omdeployer --ledgers-to-extend 518400 --contract-id CDWRADZ5GGCILLI7J2UVYNFYIYLMVY4ZZ5C3R5EUOCVLMBJ3IPPRTGD4 --durability persistent --key-xdr AAAAEAAAAAEAAAADAAAADwAAAANMb2cAAAAAAwAAUUIAAAASAAAAAAAAAADBSHPXmceuDbIEjt2YcIwzv3Ufjm3Cs5bseSin5VQUDA==
stellar contract extend --network testnet --source-account omdeployer --ledgers-to-extend 518400 --contract-id CDWRADZ5GGCILLI7J2UVYNFYIYLMVY4ZZ5C3R5EUOCVLMBJ3IPPRTGD4 --durability persistent --key-xdr AAAAEAAAAAEAAAACAAAADwAAAAVTdGF0cwAAAAAAABIAAAAAAAAAAMFIc9eZx64NsgSO3ZhwjDO/dR+ObcKzlux5KKflVBQM
stellar contract extend --network testnet --source-account omdeployer --ledgers-to-extend 518400 --contract-id CDWRADZ5GGCILLI7J2UVYNFYIYLMVY4ZZ5C3R5EUOCVLMBJ3IPPRTGD4 --durability persistent --key-xdr AAAAEAAAAAEAAAADAAAADwAAAAVUb2tlbgAAAAAAAAMAAFFCAAAAEgAAAAAAAAAA80ZL8IZ0ubWZy/w/ePo0/zq6shULZOechgwE3oHGvog=
stellar contract extend --network testnet --source-account omdeployer --ledgers-to-extend 518400 --contract-id CD5FWVEVE6BYQAVDDZCYCEFTSHHU2UYOA57OIHEQS6APQUIGNJVR6VVF --durability persistent --key-xdr AAAAEAAAAAEAAAACAAAADwAAAAZSZWNvcmQAAAAAAAMAAAAA
stellar contract extend --network testnet --source-account omdeployer --ledgers-to-extend 518400 --contract-id CD5FWVEVE6BYQAVDDZCYCEFTSHHU2UYOA57OIHEQS6APQUIGNJVR6VVF --durability persistent --key-xdr AAAAEAAAAAEAAAADAAAADwAAAAZFYXJuZWQAAAAAABIAAAAAAAAAAPNGS/CGdLm1mcv8P3j6NP86urIVC2TnnIYMBN6Bxr6IAAAAAwAAUUI=
stellar contract extend --network testnet --source-account omdeployer --ledgers-to-extend 518400 --contract-id CD5FWVEVE6BYQAVDDZCYCEFTSHHU2UYOA57OIHEQS6APQUIGNJVR6VVF --durability persistent --key-xdr AAAAEAAAAAEAAAACAAAADwAAAAVPd25lcgAAAAAAAAMAAAAA
stellar contract extend --network testnet --source-account omdeployer --ledgers-to-extend 518400 --contract-id CDWRADZ5GGCILLI7J2UVYNFYIYLMVY4ZZ5C3R5EUOCVLMBJ3IPPRTGD4 --durability persistent --key-xdr AAAAEAAAAAEAAAACAAAADwAAAAVCb2FyZAAAAAAAAAMAAFFQ
stellar contract extend --network testnet --source-account omdeployer --ledgers-to-extend 518400 --contract-id CDWRADZ5GGCILLI7J2UVYNFYIYLMVY4ZZ5C3R5EUOCVLMBJ3IPPRTGD4 --durability persistent --key-xdr AAAAEAAAAAEAAAADAAAADwAAAANMb2cAAAAAAwAAUVAAAAASAAAAAAAAAABXZERJXSFdYIQ1Uf9wpTL8nIs89TX4I61mdxsLZvN84Q==
stellar contract extend --network testnet --source-account omdeployer --ledgers-to-extend 518400 --contract-id CDWRADZ5GGCILLI7J2UVYNFYIYLMVY4ZZ5C3R5EUOCVLMBJ3IPPRTGD4 --durability persistent --key-xdr AAAAEAAAAAEAAAACAAAADwAAAAVTdGF0cwAAAAAAABIAAAAAAAAAAFdkREldIV1ghDVR/3ClMvycizz1NfgjrWZ3Gwtm83zh
```
