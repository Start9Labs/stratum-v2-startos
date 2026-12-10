# AGENTS.md

This is a StartOS service-package repository — it builds a `.s9pk` for StartOS.

Develop it inside a StartOS packaging workspace created by `start-cli s9pk init-workspace`,
which provides the packaging guide and agent context one level up. If you're reading this in a
bare clone with no workspace, the full guide is at <https://docs.start9.com/packaging>.

**Start every task at the recipe index** — `../start-technologies/projects/start-sdk/docs/src/recipes.md`
(or <https://docs.start9.com/packaging/recipes.html>). It maps an intent ("prompt the user to create
admin credentials", "expose a web UI") to the constructs, the reference pages, and a named production
package to copy. Find the recipe before you read this package's neighbours: a package you reach by
grepping may be non-conformant, and the recipe outranks it.

Freshly scaffolded? Work the
[New Package Checklist](../start-technologies/projects/start-sdk/docs/src/new-package-checklist.md)
(or <https://docs.start9.com/packaging/new-package-checklist.html>) from top to bottom. It is a
guide page, not a file in this repo — read it, don't copy it in.

Keep `README.md` (technical reference for an AI support or administering agent) and
`instructions.md` (end-user docs) in sync with your changes. This file restates neither:
whoever changes the package has both, so it carries only what they don't — repo mechanics,
a change that looks right and is not, where the next thing gets added, a naming trap, a
build or test invocation particular to this repo.

**Fix a defect you spot rather than reporting it** — you have the package open and the
context to be sure. File **a GitHub issue on this repo** only when the call isn't yours to
make: you can't pin the cause down, two defensible fixes exist, or it's too large to ride on
the work in hand. An open issue is a report, not a queue — implement one when you're asked
to or when it's labelled `Approved`, then close it with `Closes #<n>`.

Don't record work in the repo instead: no `TODO.md`, no `NOTES.md`, no `PLAN.md`. What you
verified, tried, and decided belongs in the commit message and the PR body.

## This repo

- **Host settings go in `translatorEnv` / `jdcEnv` in `utils.ts`, never in the TOML models.** The apps' environment overrides their TOMLs, so a host value written there is silently ignored.
- **Drop the `JDC__COINBASE_REWARD_SCRIPT` pin in `main.ts` before the JD Client's settings API can change the payout (sv2-apps phase 5).** It overrides the TOML, so it would silently block that API; it exists only because the v0.9.2 JD Client doesn't check the address's network, so re-check that first.
- **Update `upstreams` with `FileHelper.update()`, not `merge()`.** A merge replaces the entire array, including failover entries.
- **The JD Client's `authority_secret_key` in `utils.ts` is upstream's published default, not a secret.** Don't route it through `sdk.getSecret` or regenerate it: the translator's `authority_pubkey` is the other half of the same published pair.
- **Mount Bitcoin's `ipc` directory, not its socket, and keep the `link-ipc-socket` oneshot.** A dependency mount is always a directory, and upstream looks for `<data_dir>/[testnet4/]node.sock` while Bitcoin publishes `bitcoin-core.sock`; each network's `socketLink` in `utils.ts` must reproduce that layout exactly, or the JD Client fails at connect time.
