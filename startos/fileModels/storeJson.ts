import { FileHelper, z } from '@start9labs/start-sdk'
import { sdk } from '../sdk'
import { bitcoinNetworks } from '../utils'

// Package state: which daemons run, and the Bitcoin network the JD Client's
// socket path follows (passed in jdcEnv). Mining settings live in the TOMLs.
const shape = z.looseObject({
  mode: z.enum(['pool', 'solo', 'jd-pool']).nullable().catch(null),
  bitcoinNetwork: z.enum(bitcoinNetworks).nullable().catch(null),
})

export const storeJson = FileHelper.json(
  { base: sdk.volumes.startos, subpath: 'store.json' },
  shape,
)
