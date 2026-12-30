<p align="center">
  <img src="icon.png" alt="Stratum V2 Logo" width="21%">
</p>

# Stratum V2 on StartOS

> Everything not listed in this document should behave the same as upstream
> Stratum V2. If a feature, setting, or behavior is not mentioned here, the
> upstream documentation is accurate and fully applicable — see the
> Documentation section of `instructions.md` for links.

Packages the miner-side applications of the [Stratum Reference Implementation](https://github.com/stratum-mining/sv2-apps) — the Translator Proxy and the Job Declarator Client — as native StartOS daemons. One package covers three mining topologies, selected by a single Configure action, which writes its answers into each daemon's own TOML.

---

## Table of Contents

- [Image and Container Runtime](#image-and-container-runtime)
- [Volume and Data Layout](#volume-and-data-layout)
- [File Models](#file-models)
- [Dependencies](#dependencies)
- [Network Access and Interfaces](#network-access-and-interfaces)
- [Installation and First-Run Flow](#installation-and-first-run-flow)
- [Actions](#actions)
- [Tasks](#tasks)
- [Health Checks](#health-checks)
- [Backups and Restore](#backups-and-restore)
- [Limitations and Differences](#limitations-and-differences)
- [Quick Reference for AI Consumers](#quick-reference-for-ai-consumers)

---

## Image and Container Runtime

A single image carries both upstream binaries, so one build serves both daemons.

| Property      | Value                                                                                                    |
| ------------- | -------------------------------------------------------------------------------------------------------- |
| Image source  | `Dockerfile`, copying `jd_client_sv2` out of its official image into the official `translator_sv2` image |
| Architectures | x86_64, aarch64                                                                                          |
| Entrypoint    | Not used — each daemon runs its binary directly with `-c <toml>`                                         |

Subcontainers:

- **`translator-sub`** — runs `/app/translator_sv2`, in every mode. It never mounts anything from Bitcoin.
- **`jdc-sub`** — Solo and Job Declaration with Pool. The `link-ipc-socket` oneshot places the symlink the JD Client expects. Each `/app/jd_client_sv2` launch mounts Bitcoin's current IPC directory here and checks for the socket. The translator reaches the JD Client on `127.0.0.1` through the shared network namespace.

Attach with `start-cli package attach stratum-v2 -n <subcontainer-name>`.

## Volume and Data Layout

Two volumes: the apps' own files, and the package's state, which no daemon mounts. Bitcoin's IPC directory is mounted in from the dependency in the sovereign modes only.

| Volume          | Mount point         | Purpose                                                                                                                                                                                                             |
| --------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `main`          | `/data`             | `translator.toml` and `jdc.toml`, plus the `ipc/` symlink directory                                                                                                                                                 |
| `startos`       | not mounted         | `store.json`                                                                                                                                                                                                        |
| `bitcoind:main` or `bitcoind-testnet:main` | `/mnt/bitcoind-ipc` | The selected Bitcoin package's IPC directory, read-only — it holds only the socket. The JD Client resolves its socket as `<data_dir>/node.sock` on mainnet and `<data_dir>/testnet4/node.sock` on testnet4, so a oneshot symlinks that name under `/data/ipc` and `data_dir` points there |

## File Models

StartOS passes host settings as `TPROXY__*` and `JDC__*` environment variables (`translatorEnv` and `jdcEnv` in `startos/utils.ts`). They override listen and monitoring addresses, protocol versions, the JD Client's Noise credentials (upstream's published development static key and certificate), its Bitcoin IPC variant, network, and `data_dir`, and the extranonce space it reserves for the translator: the larger of `reserved_downstream_rollable_extranonce_size` in `jdc.toml` (8 if absent or outside 0–30) and what the translator's extranonce2 size and channel aggregation need. Within the `BitcoinCoreIpc` variant, `fee_threshold` and `min_interval` remain mining settings in `jdc.toml`. The TOMLs are never rewritten on startup. Configure updates its own fields there; other valid settings survive, including unmodelled keys. Configure reserializes TOML, so it does not preserve comments or formatting.

- **`translator.toml`** (`main`) — the Translator Proxy's config. Configure sets the primary pool in Pool mode and retains any failover pools. In sovereign modes the translator starts from a checked copy of its configuration with the local JD Client as its only upstream; it never falls back to an external pool directly. Configure also sets the username, hashrate estimate, shares per minute, extranonce2 size and channel aggregation.
- **`jdc.toml`** (`main`) — the JD Client's config. Configure sets the JD mode, reward address, coinbase signature and, in Job Declaration with Pool, the primary pool and JDS. A separately set primary JDS address is kept until the primary pool hostname changes. Other pool/JDS pairs are kept in Job Declaration with Pool; Solo clears them. In Pool mode the file stays on disk, unused.
- **`store.json`** (`startos`) — the mining mode, which decides which daemons run and whether Bitcoin is a dependency, and the Bitcoin network (`mainnet` or `testnet4`), which picks the Bitcoin package, the JD Client's socket path and the network passed to it.

`main` watches the mode and the config files used by the running daemons. It rejects a reward address that doesn't belong to the selected network and passes the checked reward script from `jdc.toml` to each JD Client launch. A TOML syntax error alone does not reload the service or stop it from picking up the next valid edit. Correct malformed TOML before opening Configure.

## Dependencies

**`bitcoind` (Bitcoin 31.0:12 or later) or `bitcoind-testnet` (Bitcoin (testnet4) 31.3:0 or later on 31.x, or 32.1:3 or later), optional and conditional.** Pool mode runs standalone. In Solo and Job Declaration with Pool, the JD Client builds block templates over IPC from whichever package the Bitcoin Network setting selects; only that one is a dependency, and it gets the IPC task. `bitcoind-testnet` is published on its developer's registry, [registry.testnet4.info](https://registry.testnet4.info), so the Bitcoin check's install message tells the user to add that registry. The **Bitcoin** health check reports unmet dependency requirements without stopping the service. The JD Client waits for those requirements and the IPC socket. A new Bitcoin run refreshes the IPC mount even if the dependency check did not observe the outage. The translator keeps its monitoring API available while it waits to connect to the JD Client. The declared version range admits only flavors and versions with IPC support.

## Network Access and Interfaces

Two interfaces, both bound directly by the daemons.

| Interface      | Id           | Type  | Port  | Purpose                                                        |
| -------------- | ------------ | ----- | ----- | -------------------------------------------------------------- |
| Stratum        | `stratum`    | `p2p` | 34255 | Raw TCP. SV1 miners connect here; the scheme is `stratum+tcp`  |
| Monitoring API | `monitoring` | `api` | 9092  | The Translator Proxy's read-only hashrate and share statistics |

The JD Client's downstream listener (34265) and its own monitoring API (9091) are not exported, and both bind `127.0.0.1`, so only this package's own daemons reach them.

## Installation and First-Run Flow

Nothing runs until the user has answered Configure, because there is no defensible default for a pool address or a payout address.

Install raises a critical task pointing at Configure, which suspends the ordinary controls until it is answered. Running Configure writes the TOMLs and `store.json` and clears the task, at which point the service can start. In the sovereign modes the dependency's own task appears on Bitcoin's page; until it is completed and Bitcoin is ready, the service runs with its Bitcoin check failing and mines nothing.

## Actions

**Configure.** Run it to choose a mining mode, and again whenever pool details, payout address, or difficulty tuning change. It updates `translator.toml` (and `jdc.toml` in the sovereign modes) and stores the mode and Bitcoin network in `store.json`. It refuses to save a text answer in the wrong form: the pool address must be a hostname or IP address without a port, the authority key 51 base58 characters, the reward address a Bitcoin address on the selected network, the coinbase signature at most 32 printable ASCII characters, and the username at most 255 printable ASCII characters with no spaces, quotes or backslashes. It prefills from both the TOMLs and `store.json`. In pool modes, enable **Remove Incompatible Failover Pools** to remove only entries whose usernames are not printable ASCII, or correct their usernames directly in the TOML before saving. Saving a change restarts the daemons and drops connected miners while they reconnect. It is allowed in any service status and clears the install-time setup task.

## Tasks

The package raises one task of its own and one on its dependency.

- **Configure this service** — raised on install, at `critical` severity, because the daemons cannot start without a pool or payout address. Cleared by running Configure. An update, restore or container rebuild raises it if any upstream username in a TOML used by the active mining mode contains characters outside printable ASCII, or if a sovereign mode's `translator.toml` has any upstream other than the local JD Client.
- **Enable IPC on Bitcoin** — an `important` task on Bitcoin's page when a sovereign mode is selected and IPC is off. It does not block Stratum V2 from starting. Enabling IPC clears the prompt; turning it off brings it back. It can be dismissed, but the Bitcoin health check raises it again while the service runs, since mining can't start without IPC. Pool mode hides it.

## Health Checks

The daemon checks probe a listening port, so each answers "did this daemon get far enough to serve" rather than "is it mining".

- **Bitcoin** (sovereign modes only) — fails, naming the step, until Bitcoin is installed in a supported version, running, healthy, and its IPC task is done. The JD Client waits on it.

- **Stratum Server** (15s grace) — the Translator Proxy opens its downstream port only after an upstream connection succeeds, so a red check most often means the upstream is unreachable rather than that the translator crashed: check the pool address and authority key in Pool mode, or the Job Declaration Client check in the sovereign modes. The logs name the failing upstream directly.
- **Job Declaration Client** (30s grace, sovereign modes only) — waits on the Bitcoin check and the socket-link oneshot. If Bitcoin passes but the client does not start, look at the logs for IPC mount or connection errors.

In the sovereign modes a red JD Client check does not stop the translator daemon. When its upstream is unavailable, the translator reports that state through the Monitoring API and keeps its Stratum port closed.

## Backups and Restore

Both volumes are copied wholesale, so a restored instance comes back with its configuration intact and starts mining again as soon as its dependency is satisfied. There is no database and no state worth preserving beyond the configuration — shares and hashrate statistics are in-memory and reset on every start, by upstream's design.

## Limitations and Differences

1. **Miner-side only.** This packages the Translator Proxy and the Job Declarator Client. Upstream's pool-side applications — the SV2 Pool server and the Job Declaration Server — are not included.
2. **No bundled dashboard yet.** Upstream's `sv2-ui` is not included; monitoring is the health checks, the Monitoring API, and the logs.
3. **The sovereign modes need Bitcoin with IPC on the same server.** They cannot use a remote node. Mainnet uses the Bitcoin service (`bitcoind`); testnet4 uses the separate Bitcoin (testnet4) service (`bitcoind-testnet`, from its developer's registry, [registry.testnet4.info](https://registry.testnet4.info)). Signet and regtest have no StartOS Bitcoin package.
4. **Job Declaration with Pool needs a pool that runs a Job Declaration Server.** Not all Stratum V2 pools do.
5. **ASIC telemetry is off by default.** The package configures no LAN subnets for upstream to scan for miner web APIs.

---

## Quick Reference for AI Consumers

```yaml
package_id: 'stratum-v2'
image: Dockerfile # stratumv2/translator_sv2 + jd_client_sv2 binary
architectures: [x86_64, aarch64]
subcontainers:
  - translator-sub # every mode
  - jdc-sub # solo and jd-pool modes
volumes:
  main: /data
  startos: null # not mounted
file_models:
  - translator.toml # main
  - jdc.toml # main
  - store.json # startos, mode only
startos_managed_env_vars: [TPROXY__*, JDC__*] # host settings; override the TOMLs
dependencies: [bitcoind] # only when mode is solo or jd-pool
interfaces:
  stratum: { type: p2p, port: 34255 }
  monitoring: { type: api, port: 9092 }
actions:
  - configure
tasks:
  - { action: configure, severity: critical }
  - { action: 'bitcoind:ipc', severity: critical }
health_checks:
  - translator
  - jdc # sovereign modes only
  - bitcoin # sovereign modes only
```
