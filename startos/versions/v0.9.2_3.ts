import { FileHelper, IMPOSSIBLE, VersionInfo, z } from '@start9labs/start-sdk'
import { rm } from 'fs/promises'
import {
  configuredJdc,
  configuredTranslator,
  type Config,
} from '../actions/configure'
import { jdcToml } from '../fileModels/jdcToml'
import { storeJson } from '../fileModels/storeJson'
import { translatorToml } from '../fileModels/translatorToml'
import { sdk } from '../sdk'
import { bitcoinNetworkSchema } from '../utils'

// Before 0.9.2:3, only main/store.json is authoritative.
const legacyShape = z.looseObject({
  mode: z.enum(['pool', 'solo', 'jd-pool']).nullable().catch(null),
  poolAddress: z.string().nullable().catch(null),
  poolPort: z.number().nullable().catch(null),
  poolAuthorityPubkey: z.string().nullable().catch(null),
  jdsPort: z.number().catch(3334),
  bitcoinNetwork: bitcoinNetworkSchema,
  coinbaseRewardAddress: z.string().nullable().catch(null),
  jdcSignature: z.string().catch('StratumV2 on StartOS'),
  username: z.string().nullable().catch(null),
  minHashrateThs: z.number().catch(100),
  sharesPerMinute: z.number().catch(6),
  extranonce2Size: z.number().catch(4),
  aggregateChannels: z.boolean().catch(false),
})

const legacyStore = FileHelper.json(
  { base: sdk.volumes.main, subpath: 'store.json' },
  legacyShape,
)

function legacyConfig(s: z.infer<typeof legacyShape>): Config | null {
  if (!s.mode || !s.username) return null
  const pool =
    s.poolAddress && s.poolPort && s.poolAuthorityPubkey
      ? {
          poolAddress: s.poolAddress,
          poolPort: s.poolPort,
          poolAuthorityPubkey: s.poolAuthorityPubkey,
          removeIncompatibleFailovers: false,
        }
      : null
  const jd = s.coinbaseRewardAddress
    ? {
        bitcoinNetwork: s.bitcoinNetwork,
        coinbaseRewardAddress: s.coinbaseRewardAddress,
        jdcSignature: s.jdcSignature,
      }
    : null
  const connection =
    s.mode === 'pool'
      ? pool && { selection: 'pool' as const, value: pool }
      : s.mode === 'solo'
        ? jd && { selection: 'solo' as const, value: jd }
        : pool &&
          jd && {
            selection: 'jd-pool' as const,
            value: { ...pool, jdsPort: s.jdsPort, ...jd },
          }
  if (!connection) return null
  return {
    connection,
    username: s.username,
    minHashrateThs: s.minHashrateThs,
    sharesPerMinute: s.sharesPerMinute,
    extranonce2Size: s.extranonce2Size,
    aggregateChannels: s.aggregateChannels,
  }
}

export const v_0_9_2_3 = VersionInfo.of({
  version: '0.9.2:3',
  releaseNotes: {
    en_US:
      "Requires StartOS 0.4.3 or later. Changes made directly to translator.toml or jdc.toml are now kept instead of being overwritten when the service starts. The Job Declaration Client's monitoring API is no longer reachable from other services on this server.",
    es_ES:
      'Requiere StartOS 0.4.3 o posterior. Los cambios hechos directamente en translator.toml o jdc.toml ahora se conservan en lugar de sobrescribirse al iniciar el servicio. La API de monitoreo del Cliente de Declaración de Trabajo ya no es accesible desde otros servicios de este servidor.',
    de_DE:
      'Erfordert StartOS 0.4.3 oder neuer. Änderungen, die direkt an translator.toml oder jdc.toml vorgenommen werden, bleiben jetzt erhalten, statt beim Start des Dienstes überschrieben zu werden. Die Monitoring-API des Job-Declaration-Clients ist für andere Dienste auf diesem Server nicht mehr erreichbar.',
    pl_PL:
      'Wymaga StartOS 0.4.3 lub nowszego. Zmiany wprowadzone bezpośrednio w translator.toml lub jdc.toml są teraz zachowywane, zamiast być nadpisywane przy uruchomieniu usługi. API monitorowania Klienta Deklaracji Zadań nie jest już dostępne dla innych usług na tym serwerze.',
    fr_FR:
      "Nécessite StartOS 0.4.3 ou une version ultérieure. Les modifications apportées directement à translator.toml ou jdc.toml sont désormais conservées au lieu d'être écrasées au démarrage du service. L'API de supervision du Client de Déclaration de Travaux n'est plus accessible depuis les autres services de ce serveur.",
  },
  migrations: {
    up: async ({ effects }) => {
      const legacy = await legacyStore.read().once()
      if (!legacy) return
      const config = legacyConfig(legacy)
      if (config) {
        const c = config.connection
        if (c.selection === 'pool') {
          await rm(jdcToml.path, { force: true })
        } else {
          // 0.9.2:3 stores the network in jdc.toml.
          const jdc = configuredJdc(config, c, null)
          await jdcToml.write(effects, {
            ...jdc,
            template_provider_type: {
              ...jdc.template_provider_type,
              BitcoinCoreIpc: {
                ...jdc.template_provider_type.BitcoinCoreIpc,
                network: c.value.bitcoinNetwork,
              },
            },
          })
        }
        await translatorToml.write(effects, configuredTranslator(config, null))
        await storeJson.merge(effects, { mode: c.selection })
      }
      await rm(legacyStore.path)
    },
    down: IMPOSSIBLE,
  },
})
