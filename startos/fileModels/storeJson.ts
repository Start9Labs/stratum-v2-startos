import { FileHelper, z } from '@start9labs/start-sdk'
import { sdk } from '../sdk'

// Package state only: which daemons run. Mining settings live in the TOMLs.
const shape = z.looseObject({
  mode: z.enum(['pool', 'solo', 'jd-pool']).nullable().catch(null),
})

export const storeJson = FileHelper.json(
  { base: sdk.volumes.startos, subpath: 'store.json' },
  shape,
)
