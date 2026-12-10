import { FileHelper, z } from '@start9labs/start-sdk'
import { sdk } from '../sdk'
import { bitcoinNetworkSchema } from '../utils'

// Package state: which daemons run, and which Bitcoin package (network) the JD
// Client uses. Mining settings live in the TOMLs.
const shape = z.looseObject({
  mode: z.enum(['pool', 'solo', 'jd-pool']).nullable().catch(null),
  bitcoinNetwork: bitcoinNetworkSchema,
})

export const storeJson = FileHelper.json(
  { base: sdk.volumes.startos, subpath: 'store.json' },
  shape,
)
