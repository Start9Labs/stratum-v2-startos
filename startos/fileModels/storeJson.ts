import { FileHelper, z } from '@start9labs/start-sdk'
import { sdk } from '../sdk'

// Package state only: which daemons run. Every setting the apps read lives in
// translator.toml and jdc.toml.
const shape = z.looseObject({
  mode: z.enum(['pool', 'solo', 'jd-pool']).nullable().catch(null),
})

export const storeJson = FileHelper.json(
  { base: sdk.volumes.startos, subpath: 'store.json' },
  shape,
)
