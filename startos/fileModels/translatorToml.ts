import { FileHelper, z } from '@start9labs/start-sdk'
import { sdk } from '../sdk'
import {
  defaultSharesPerMinute,
  tomlNumber,
  workerHashrateExtension,
} from '../utils'

export const hashesPerTerahash = 1e12
export const defaultMinHashrateThs = 100
export const defaultExtranonce2Size = 4
export const defaultAggregateChannels = false

const upstreamShape = z.looseObject({
  address: z.string().catch(''),
  port: z.number().int().catch(0),
  authority_pubkey: z.string().catch(''),
  user_identity: z.string().catch(''),
})

const difficultyShape = z.looseObject({
  min_individual_miner_hashrate: tomlNumber.catch(
    defaultMinHashrateThs * hashesPerTerahash,
  ),
  shares_per_minute: tomlNumber.catch(defaultSharesPerMinute),
  enable_vardiff: z.boolean().catch(true),
  job_keepalive_interval_secs: z.number().int().min(0).max(65_535).catch(60),
})

// Mining settings only; the host's settings come from translatorEnv.
const shape = z.looseObject({
  downstream_extranonce2_size: z.number().int().catch(defaultExtranonce2Size),
  aggregate_channels: z.boolean().catch(defaultAggregateChannels),
  supported_extensions: z.array(z.number()).catch([workerHashrateExtension]),
  monitoring_cache_refresh_secs: z.number().int().nonnegative().catch(15),
  downstream_difficulty_config: difficultyShape.catch(() =>
    difficultyShape.parse({}),
  ),
  upstreams: z.array(upstreamShape).catch([]),
})

export const translatorToml = FileHelper.toml(
  { base: sdk.volumes.main, subpath: 'translator.toml' },
  shape,
)
