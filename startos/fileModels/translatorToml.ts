import { FileHelper, z } from '@start9labs/start-sdk'
import { sdk } from '../sdk'
import {
  defaultSharesPerMinute,
  monitoringPort,
  stratumPort,
  sv2Version,
  tomlNumber,
  withEscapedTomlControls,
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

const monitoringAddress = `0.0.0.0:${monitoringPort}`

const shape = z.looseObject({
  downstream_address: z.literal('::').catch('::'),
  downstream_port: z.literal(stratumPort).catch(stratumPort),
  max_supported_version: z.literal(sv2Version).catch(sv2Version),
  min_supported_version: z.literal(sv2Version).catch(sv2Version),
  downstream_extranonce2_size: z.number().int().catch(defaultExtranonce2Size),
  aggregate_channels: z.boolean().catch(defaultAggregateChannels),
  supported_extensions: z.array(z.number()).catch([workerHashrateExtension]),
  monitoring_address: z.literal(monitoringAddress).catch(monitoringAddress),
  monitoring_cache_refresh_secs: z.number().int().nonnegative().catch(15),
  downstream_difficulty_config: difficultyShape.catch(() =>
    difficultyShape.parse({}),
  ),
  upstreams: z.array(upstreamShape).catch([]),
})

export const translatorToml = withEscapedTomlControls(
  FileHelper.toml(
    { base: sdk.volumes.main, subpath: 'translator.toml' },
    shape,
  ),
)
