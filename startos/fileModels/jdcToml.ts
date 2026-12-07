import { FileHelper, z } from '@start9labs/start-sdk'
import { sdk } from '../sdk'
import {
  bitcoinNetworks,
  defaultSharesPerMinute,
  jdcAuthorityPublicKey,
  jdcAuthoritySecretKey,
  jdcDataDir,
  jdcHost,
  jdcMonitoringPort,
  jdcPort,
  sv2Version,
  tomlNumber,
  withEscapedTomlControls,
  workerHashrateExtension,
} from '../utils'

export const defaultBitcoinNetwork = 'mainnet'
export const defaultJdcSignature = 'StratumV2 on StartOS'

const upstreamShape = z.looseObject({
  authority_pubkey: z.string().catch(''),
  pool_address: z.string().catch(''),
  pool_port: z.number().int().catch(0),
  jds_address: z.string().catch(''),
  jds_port: z.number().int().catch(0),
  user_identity: z.string().catch(''),
})

const ipcShape = z.looseObject({
  version: z.literal(31).catch(31),
  network: z.enum(bitcoinNetworks).catch(defaultBitcoinNetwork),
  data_dir: z.literal(jdcDataDir).catch(jdcDataDir),
  fee_threshold: z.number().catch(100),
  min_interval: z.number().catch(5),
})

const templateProviderShape = z.looseObject({
  BitcoinCoreIpc: ipcShape.catch(() => ipcShape.parse({})),
})

const listeningAddress = `${jdcHost}:${jdcPort}`
const monitoringAddress = `${jdcHost}:${jdcMonitoringPort}`

const shape = z.looseObject({
  listening_address: z.literal(listeningAddress).catch(listeningAddress),
  max_supported_version: z.literal(sv2Version).catch(sv2Version),
  min_supported_version: z.literal(sv2Version).catch(sv2Version),
  authority_public_key: z
    .literal(jdcAuthorityPublicKey)
    .catch(jdcAuthorityPublicKey),
  authority_secret_key: z
    .literal(jdcAuthoritySecretKey)
    .catch(jdcAuthoritySecretKey),
  cert_validity_sec: z.number().int().catch(3600),
  shares_per_minute: tomlNumber.catch(defaultSharesPerMinute),
  share_batch_size: z.number().int().catch(10),
  // SOLOMINING mines to the user's own address with no pool; FULLTEMPLATE
  // declares user-built templates to a pool's JD server, which pays out.
  mode: z.enum(['SOLOMINING', 'FULLTEMPLATE']).catch('SOLOMINING'),
  jdc_signature: z.string().catch(defaultJdcSignature),
  coinbase_reward_script: z.string().catch(''),
  supported_extensions: z.array(z.number()).catch([workerHashrateExtension]),
  supported_downstream_extensions: z
    .array(z.number())
    .catch([workerHashrateExtension]),
  monitoring_address: z.literal(monitoringAddress).catch(monitoringAddress),
  monitoring_cache_refresh_secs: z.number().int().nonnegative().catch(15),
  upstreams: z.array(upstreamShape).catch([]),
  template_provider_type: templateProviderShape.catch(() =>
    templateProviderShape.parse({}),
  ),
})

export const jdcToml = withEscapedTomlControls(
  FileHelper.toml({ base: sdk.volumes.main, subpath: 'jdc.toml' }, shape),
)
