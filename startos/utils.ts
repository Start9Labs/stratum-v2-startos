import { FileHelper, z } from '@start9labs/start-sdk'

// Port the Translator Proxy listens on for SV1 miners (stratum+tcp).
export const stratumPort = 34255

// Translator Proxy's read-only HTTP monitoring API.
export const monitoringPort = 9092

// JD Client's downstream listener and monitoring API, both bound to loopback.
export const jdcHost = '127.0.0.1'
export const jdcPort = 34265
export const jdcMonitoringPort = 9091

export const defaultSharesPerMinute = 6

// TOML integers outside the safe number range parse as bigints.
export const tomlNumber = z.union([z.number(), z.bigint().transform(Number)])

// @iarna/toml escapes only the first residual control character per string.
export function withEscapedTomlControls<A>(
  model: FileHelper<A>,
): FileHelper<A> {
  return FileHelper.raw(
    model.path,
    (value) =>
      model
        .writeData(value)
        .replace(
          /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,
          (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`,
        ),
    model.readData,
    model.validate,
  )
}

export const sv2Version = 2

// SV2 extension 0x0002, Worker-Specific Hashrate Tracking.
export const workerHashrateExtension = 0x0002

// SRI's well-known JD Client authority keypair (the translator authenticates the
// local JDC with this; not a secret — it's the published SRI default).
export const jdcAuthorityPublicKey =
  '9auqWEzQDVyd2oe1JVGFLMLHZtCo2FFqZwtKA5gd9xbuEu7PH72'
export const jdcAuthoritySecretKey =
  'mkDLTBBRxdBv998612qipDYoTK3YUrqLe8uWw7gu3iXbSrn2n'

// Bitcoin's IPC directory, mounted read-only. It holds `bitcoin-core.sock`,
// but the JD Client resolves its socket as `${dataDir}/[network/]node.sock`, so
// jdcDataDir holds a symlink under that name rather than being the mount itself.
// A dependency mount can only be a directory: MountTarget.filetype is
// skip_deserializing in start-core, so mounting the socket directly is rejected.
export const bitcoindIpcMount = '/mnt/bitcoind-ipc'
export const bitcoindSocketName = 'bitcoin-core.sock'
export const jdcDataDir = '/data/ipc'

export const bitcoinNetworks = [
  'mainnet',
  'testnet4',
  'signet',
  'regtest',
] as const
export type BitcoinNetwork = (typeof bitcoinNetworks)[number]

export function ipcSocketLink(network: BitcoinNetwork): string {
  return network === 'mainnet'
    ? `${jdcDataDir}/node.sock`
    : `${jdcDataDir}/${network}/node.sock`
}
