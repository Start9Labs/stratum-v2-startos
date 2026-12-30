import { FileHelper, TOML, utils, z, type T } from '@start9labs/start-sdk'

// Port the Translator Proxy listens on for SV1 miners (stratum+tcp).
export const stratumPort = 34255

// Translator Proxy's read-only HTTP monitoring API.
export const monitoringPort = 9092

// JD Client's downstream listener and monitoring API, both bound to loopback.
export const jdcHost = '127.0.0.1'
export const jdcPort = 34265
export const jdcMonitoringPort = 9091

export const defaultSharesPerMinute = 6

export const printableAsciiCharacter = '[ -~]'
const printableAscii = new RegExp(`^${printableAsciiCharacter}*$`)

export const isCompatibleUserIdentity = ({
  user_identity,
}: {
  user_identity: string
}) => printableAscii.test(user_identity)

// The translator's config loader resolves upstream paths case-insensitively.
const isTranslatorUpstreamAlias = (key: string) =>
  key !== 'upstreams' && /^upstreams(?:$|\.|\[)/i.test(key)

export function withoutTranslatorUpstreamAliases(
  config: Record<string, unknown>,
) {
  return Object.fromEntries(
    Object.entries(config).filter(([key]) => !isTranslatorUpstreamAlias(key)),
  )
}

// Any other upstream in a sovereign mode would bypass the JD Client.
export function isRoutedThroughJdc(config: {
  upstreams: { address: string; port: number }[]
  [key: string]: unknown
}) {
  const { upstreams } = config
  return (
    !Object.keys(config).some(isTranslatorUpstreamAlias) &&
    upstreams.length === 1 &&
    upstreams[0].address === jdcHost &&
    upstreams[0].port === jdcPort
  )
}

export function rewardAddressFromScript(script: string | undefined) {
  const match = script?.match(
    /^addr(?:\(([^()]*)\)|\{([^{}]*)\})(?:#[a-z0-9]{8})?$/,
  )
  return match?.[1] ?? match?.[2]
}

// TOML integers outside the safe number range parse as bigints.
export const tomlNumber = z.union([z.number(), z.bigint().transform(Number)])

// A malformed edit leaves the running config and watcher intact.
export async function readWatchedToml<A>(
  file: FileHelper<A>,
  effects: T.Effects,
): Promise<{ source: string; config: A } | null> {
  const value = await FileHelper.string(file.path)
    .read(
      (raw) => {
        try {
          return { source: raw, config: file.validate(file.readData(raw)) }
        } catch (error) {
          if (!(error instanceof TOML.TomlError)) throw error
          console.warn(
            `Invalid TOML at ${file.path}:${error.line}:${error.column}`,
          )
          return error
        }
      },
      (previous, next) =>
        next instanceof TOML.TomlError ||
        (!(previous instanceof TOML.TomlError) &&
          utils.deepEqual(previous?.config, next?.config)),
    )
    .const(effects)
  if (value instanceof TOML.TomlError) throw value
  return value
}

export function leaveMalformedToml(error: unknown) {
  if (!(error instanceof TOML.TomlError)) throw error
}

export const sv2Version = 2

// SV2 extension 0x0002, Worker-Specific Hashrate Tracking.
export const workerHashrateExtension = 0x0002

// SRI's published development credentials, valid until 2106 and not a secret. The
// certificate is the authority's signature over the static key, so all three
// change together; the translator authenticates the local JDC with the authority.
export const jdcAuthorityPublicKey =
  '9auqWEzQDVyd2oe1JVGFLMLHZtCo2FFqZwtKA5gd9xbuEu7PH72'
const jdcStaticPrivateKey = '2Zdzjqd9c7EB4C9FBuqyDNzErruL4DNrJHoL5jhdE6QVArUTR8'
const jdcCertificate =
  '11HpWbvGUzBwSTTVZMX6Dc1bVAupxFfvzkFqWfcQzXwVWWeCFQ6rQTDtrNbv4ncSx11gBb1trRbuhuCuXNptqbQBHnyx4VJKULV9e4AWew'

// The JD Client refuses to load either legacy Noise setting.
export function withoutLegacyJdcCredentials<A extends Record<string, unknown>>(
  config: A,
) {
  const { cert_validity_sec, authority_secret_key, ...current } = config
  return current
}

// Bitcoin's IPC directory, mounted read-only. It holds `bitcoin-core.sock`,
// but the JD Client resolves its socket as `${dataDir}/[network/]node.sock`, so
// jdcDataDir holds a symlink under that name rather than being the mount itself.
// A dependency mount can only be a directory: MountTarget.filetype is
// skip_deserializing in start-core, so mounting the socket directly is rejected.
export const bitcoindIpcMount = '/mnt/bitcoind-ipc'
export const bitcoindSocketName = 'bitcoin-core.sock'
const jdcDataDir = '/data/ipc'

// Each network needs its own Bitcoin package; the JD Client derives its socket
// path from the network, and it does not check a payout address's network.
export const bitcoinNetworks = {
  mainnet: {
    dependencyId: 'bitcoind',
    socketLink: `${jdcDataDir}/node.sock`,
    addressPattern:
      /^(?:[13][a-km-zA-HJ-NP-Z1-9]{25,39}|bc1[a-z0-9]{6,90}|BC1[A-Z0-9]{6,90})$/,
  },
  testnet4: {
    dependencyId: 'bitcoind-testnet',
    socketLink: `${jdcDataDir}/testnet4/node.sock`,
    addressPattern:
      /^(?:[mn2][a-km-zA-HJ-NP-Z1-9]{25,39}|tb1[a-z0-9]{6,90}|TB1[A-Z0-9]{6,90})$/,
  },
} as const
export type BitcoinNetwork = keyof typeof bitcoinNetworks
export const defaultBitcoinNetwork: BitcoinNetwork = 'mainnet'

// Bitcoin (testnet4) restored IPC in 31.3:0 and 32.1:3 (remcoros/bitcoind-testnet4-startos#20).
// Its 32.x releases before 32.1:3 lack it.
export const testnetIpcVersions = { v31: '31.3:0', v32: '32.1:3' } as const
export const testnetIpcRange = `(>=${testnetIpcVersions.v31} && <32.0.0:0) || >=${testnetIpcVersions.v32}`
export const testnetRegistryUrl = 'https://registry.testnet4.info'
export const bitcoinNetworkSchema = z
  .enum(Object.keys(bitcoinNetworks) as [BitcoinNetwork, ...BitcoinNetwork[]])
  .catch(defaultBitcoinNetwork)

// Settings that depend on how StartOS runs the apps, not on how the user mines.
// The apps read them from the environment, which overrides their TOMLs, so the
// TOMLs hold only mining settings and the apps' own API can't change these.
export const translatorEnv = {
  TPROXY__DOWNSTREAM_ADDRESS: '::',
  TPROXY__DOWNSTREAM_PORT: String(stratumPort),
  TPROXY__MAX_SUPPORTED_VERSION: String(sv2Version),
  TPROXY__MIN_SUPPORTED_VERSION: String(sv2Version),
  TPROXY__MONITORING_ADDRESS: `0.0.0.0:${monitoringPort}`,
}

// Bytes the Translator Proxy adds to a miner's extranonce2 in an aggregated channel.
const aggregatedPrefixBytes = 2

// The JD Client refuses a channel that needs more than it reserved upstream.
export const reservedExtranonceSize = (
  configured: number,
  translator: {
    downstream_extranonce2_size: number
    aggregate_channels: boolean
  },
) =>
  Math.max(
    configured,
    translator.downstream_extranonce2_size +
      (translator.aggregate_channels ? aggregatedPrefixBytes : 0),
  )

// Upstream merges unset BitcoinCoreIpc fields from the matching TOML variant.
export const jdcEnv = (network: BitcoinNetwork, extranonceSize: number) => ({
  JDC__LISTENING_ADDRESS: `${jdcHost}:${jdcPort}`,
  JDC__MAX_SUPPORTED_VERSION: String(sv2Version),
  JDC__MIN_SUPPORTED_VERSION: String(sv2Version),
  JDC__AUTHORITY_PUBLIC_KEY: jdcAuthorityPublicKey,
  JDC__STATIC_PRIVATE_KEY: jdcStaticPrivateKey,
  JDC__CERTIFICATE: jdcCertificate,
  JDC__MONITORING_ADDRESS: `${jdcHost}:${jdcMonitoringPort}`,
  JDC__RESERVED_DOWNSTREAM_ROLLABLE_EXTRANONCE_SIZE: String(extranonceSize),
  JDC__TEMPLATE_PROVIDER_TYPE__BITCOINCOREIPC__NETWORK: network,
  JDC__TEMPLATE_PROVIDER_TYPE__BITCOINCOREIPC__DATA_DIR: jdcDataDir,
})
