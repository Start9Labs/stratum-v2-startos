import { FileHelper, z } from '@start9labs/start-sdk'
import { sdk } from '../sdk'
import {
  defaultSharesPerMinute,
  tomlNumber,
  workerHashrateExtension,
} from '../utils'

export const defaultJdcSignature = 'StratumV2 on StartOS'

const upstreamShape = z.looseObject({
  authority_pubkey: z.string().catch(''),
  pool_address: z.string().catch(''),
  pool_port: z.number().int().catch(0),
  jds_address: z.string().catch(''),
  jds_port: z.number().int().catch(0),
  user_identity: z.string().catch(''),
})

const ipcMiningShape = z.looseObject({
  fee_threshold: z
    .union([z.number().int().nonnegative(), z.bigint().nonnegative()])
    .catch(100),
  min_interval: z.number().int().min(0).max(255).catch(5),
})

const templateProviderShape = z.looseObject({
  BitcoinCoreIpc: ipcMiningShape.catch(() => ipcMiningShape.parse({})),
})

// Mining settings only; the host's settings come from jdcEnv.
const shape = z.looseObject({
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
  reserved_downstream_rollable_extranonce_size: z
    .number()
    .int()
    .min(0)
    .max(30)
    .catch(8),
  monitoring_cache_refresh_secs: z.number().int().nonnegative().catch(15),
  upstreams: z.array(upstreamShape).catch([]),
  template_provider_type: templateProviderShape.catch(() =>
    templateProviderShape.parse({}),
  ),
})

export const jdcToml = FileHelper.toml(
  { base: sdk.volumes.main, subpath: 'jdc.toml' },
  shape,
)
