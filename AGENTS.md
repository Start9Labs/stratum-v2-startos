# AGENTS.md

This is a StartOS service-package repository — it builds a `.s9pk` for StartOS.

Develop it inside a StartOS packaging workspace created by `start-cli s9pk init-workspace`,
which provides the packaging guide and agent context one level up. If you're reading this in a
bare clone with no workspace, the full guide is at <https://docs.start9.com/packaging>.

## This repo

- **Host settings go in `translatorEnv` / `jdcEnv` in `utils.ts`, never in the TOML models.** The apps' environment overrides their TOMLs, so a host value written there is silently ignored.
- **Drop the `JDC__COINBASE_REWARD_SCRIPT` pin in `main.ts` before the JD Client's settings API can change the payout (sv2-apps phase 5).** It overrides the TOML, so it would silently block that API; it exists only because the v0.10.0 JD Client doesn't check the address's network, so re-check that first.
- **The translator runs from a copy of `translator.toml` made at launch.** If its settings API starts saving to its config file, those edits land in the copy and are lost; write them back or drop the copy first.
- **Update `upstreams` with `FileHelper.update()`, not `merge()`.** A merge replaces the entire array, including failover entries.
- **The JD Client's static key and certificate in `utils.ts` are upstream's published development credentials, not secrets.** Don't route them through `sdk.getSecret` or regenerate them: the certificate is signed by the authority whose public key is the translator's `authority_pubkey`.
- **Mount Bitcoin's `ipc` directory, not its socket, and keep the `link-ipc-socket` oneshot.** A dependency mount is always a directory, and upstream looks for `<data_dir>/[testnet4/]node.sock` while Bitcoin publishes `bitcoin-core.sock`; each network's `socketLink` in `utils.ts` must reproduce that layout exactly, or the JD Client fails at connect time.
