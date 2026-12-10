import type { T } from '@start9labs/start-sdk'
import { ipc } from 'bitcoin-core-startos/startos/actions/ipc'
import { storeJson } from './fileModels/storeJson'
import { i18n } from './i18n'
import { bitcoinDescription, bitcoinTestnetDescription } from './manifest/i18n'
import { sdk } from './sdk'
import {
  bitcoinNetworks,
  testnetIpcVersion,
  type BitcoinNetwork,
} from './utils'

export const ipcReplayId = (network: BitcoinNetwork) =>
  `${bitcoinNetworks[network].dependencyId}:ipc`

// Important, not critical: a critical dependency task would stop this service
// before its Bitcoin health check could say what to do. Important tasks can be
// dismissed, so the health check re-raises it whenever it is missing. The
// testnet4 package's `ipc` action matches the mainnet one this imports.
export const raiseIpcTask = (effects: T.Effects, network: BitcoinNetwork) =>
  sdk.action.createTask(
    effects,
    bitcoinNetworks[network].dependencyId,
    ipc,
    'important',
    {
      replayId: ipcReplayId(network),
      input: {
        kind: 'partial',
        accept: [{ enableIpc: true }],
        set: { enableIpc: true },
      },
      when: { condition: 'input-not-matches', once: false },
      reason: i18n(
        'Sovereign mining reads block templates from Bitcoin over its IPC socket.',
      ),
    },
  )

function bitcoinDependency(
  network: BitcoinNetwork,
  options: {
    description: T.LocaleString
    metadata: { title: string; icon: string }
    versionRange: string
  },
) {
  return sdk.Dependency.optional(bitcoinNetworks[network].dependencyId, {
    ...options,
    kind: 'running',
    healthChecks: ['bitcoind'],
    enabled: async ({ effects }) =>
      (await storeJson
        .read(
          ({ mode, bitcoinNetwork }) =>
            mode !== null && mode !== 'pool' && bitcoinNetwork === network,
        )
        .const(effects)) === true,
  }).withInit((effects) => raiseIpcTask(effects, network))
}

const bitcoind = bitcoinDependency('mainnet', {
  description: bitcoinDescription,
  metadata: {
    title: 'Bitcoin',
    icon: 'https://raw.githubusercontent.com/Start9Labs/bitcoin-core-startos/feec0b1dae42961a257948fe39b40caf8672fce1/dep-icon.svg',
  },
  versionRange: '>=31.0:12',
})

const bitcoindTestnet = bitcoinDependency('testnet4', {
  description: bitcoinTestnetDescription,
  metadata: {
    title: 'Bitcoin (testnet4)',
    icon: 'https://raw.githubusercontent.com/remcoros/bitcoind-testnet4-startos/93373ff2cc6808b72e0472893a7dcaa693babcc1/dep-icon.svg',
  },
  versionRange: `>=${testnetIpcVersion}`,
})

export const dependencies = sdk.Dependencies.of()
  .addDependency(bitcoind)
  .addDependency(bitcoindTestnet)
