# Stratum V2

## Documentation

- [Translator Proxy reference](https://github.com/stratum-mining/sv2-apps/blob/main/miner-apps/translator/README.md) — the SV1-to-SV2 translator's own documentation and full configuration reference.
- [Job Declarator Client reference](https://github.com/stratum-mining/sv2-apps/blob/main/miner-apps/jd-client/README.md) — how job declaration and solo mining work.
- [Stratum V2 specification](https://stratumprotocol.org/specification/) — the protocol itself.

## What you get on StartOS

Your existing miners speak Stratum V1 (Bitaxe, Antminer, and most ASICs). This service sits between them and Stratum V2, in one of three modes:

- **Pool** — your miners mine to a Stratum V2 pool.
- **Solo (Sovereign)** — your miners mine to your own Bitcoin node, and the block reward goes to your address. No pool.
- **Job Declaration with Pool** — you build your own block templates from your node and declare them to a pool, while the pool still handles payouts. You choose the transactions; the pool smooths your income.

Two interfaces are exposed: **Stratum**, which your miners connect to, and a read-only **Monitoring API** with hashrate and share statistics.

## Getting set up

Solo and Job Declaration with Pool both mine from your own node, so **install Bitcoin 31.0:12 or later first**, or, to test on testnet4, **Bitcoin (testnet4) 31.3:0 or later on 31.x, or 32.1:3 or later** from [registry.testnet4.info](https://registry.testnet4.info): add it in **System → Registries**, then install Bitcoin (testnet4) from the Marketplace. Pool mode needs no Bitcoin node.

1. Open the **Configure** task shown after install and choose a **Mining Mode**.
2. Fill in the fields for that mode:
   - **Pool** — the pool's address, port, and authority public key (pools publish this), plus a username or worker name, often your payout address.
   - **Solo (Sovereign)** — the Bitcoin network, the address on that network that should receive the block reward, and a short coinbase signature, up to 32 plain ASCII characters.
   - **Job Declaration with Pool** — the pool fields above plus the pool's Job Declaration Server port, and the Solo fields; the reward address is used as a solo fallback payout.
3. Save. In the two sovereign modes, StartOS raises a task on Bitcoin asking you to enable its IPC socket — complete it, then start Bitcoin.
4. Start Stratum V2.
5. Copy the **Stratum** address from the Interfaces tab and set it as the pool URL in each miner's settings.

## Using Stratum V2

### Monitoring

The **Stratum Server** health check turns green once the upstream connection is established and your miners can connect. In sovereign modes, the **Bitcoin** check tells you if Bitcoin needs to be installed, updated, started, or configured for IPC. Stratum V2 stays running while it waits for Bitcoin and starts mining once the **Job Declaration Client** and translator are ready. The **Monitoring API** interface reports why the translator is waiting at `/api/v1/state` and serves hashrate and share statistics when mining. The service logs show miners connecting and submitting shares.

### Configure

Run **Configure** again at any time to switch modes or change connection details. The service picks up the new settings and reconnects. Enable **Aggregate Channels** for DMND.

All pool usernames, including failover usernames, must use printable ASCII. If a failover username is incompatible, correct it in the configuration file or enable **Remove Incompatible Failover Pools** in Configure. Only incompatible failover entries are removed by this setting. Switching to a sovereign mode removes Translator Proxy fallbacks, and switching to Solo removes Job Declarator Client fallbacks.

## Limitations

- The sovereign modes require a Bitcoin version with IPC support, running on this same server.
- The sovereign modes support Mainnet, using the Bitcoin service, and Testnet4, using the separate Bitcoin (testnet4) service. Bitcoin (testnet4) comes from its developer's registry, [registry.testnet4.info](https://registry.testnet4.info). Signet and regtest aren't supported.
- Job Declaration with Pool additionally requires a pool that runs a Job Declaration Server; not all Stratum V2 pools do.
