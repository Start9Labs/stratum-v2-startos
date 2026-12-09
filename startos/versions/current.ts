import {
  FileHelper,
  IMPOSSIBLE,
  TOML,
  VersionInfo,
  z,
} from '@start9labs/start-sdk'
import { jdcToml } from '../fileModels/jdcToml'
import { storeJson } from '../fileModels/storeJson'
import { translatorToml } from '../fileModels/translatorToml'
import { bitcoinNetworks } from '../utils'

// Host settings 0.9.2:3 wrote into the TOMLs; they now come from the environment.
const translatorHostKeys = [
  'downstream_address',
  'downstream_port',
  'max_supported_version',
  'min_supported_version',
  'monitoring_address',
]
const jdcHostKeys = [
  'listening_address',
  'max_supported_version',
  'min_supported_version',
  'authority_public_key',
  'authority_secret_key',
  'monitoring_address',
]
const ipcHostKeys = ['version', 'network', 'data_dir']

const tomlObject = z.looseObject({})
const legacyJdc = FileHelper.toml(jdcToml.path, tomlObject)
const legacyTranslator = FileHelper.toml(translatorToml.path, tomlObject)
const legacyNetwork = z.enum(bitcoinNetworks)
const legacyProvider = z.looseObject({ BitcoinCoreIpc: tomlObject })

const without = (value: Record<string, unknown>, keys: string[]) =>
  Object.fromEntries(
    Object.entries(value).filter(([key]) => !keys.includes(key)),
  )

function leaveMalformedToml(error: unknown) {
  if (!(error instanceof TOML.TomlError)) throw error
}

export const current = VersionInfo.of({
  version: '0.9.2:4',
  releaseNotes: {
    en_US:
      'Stratum V2 now starts and reports what it is waiting for when Bitcoin is not installed, running or ready, then begins mining once it is.',
    es_ES:
      'Stratum V2 ahora se inicia e indica qué está esperando cuando Bitcoin no está instalado, en ejecución o listo, y empieza a minar en cuanto lo está.',
    de_DE:
      'Stratum V2 startet jetzt und zeigt an, worauf es wartet, wenn Bitcoin nicht installiert, gestartet oder bereit ist, und beginnt mit dem Mining, sobald es so weit ist.',
    pl_PL:
      'Stratum V2 uruchamia się teraz i pokazuje, na co czeka, gdy Bitcoin nie jest zainstalowany, uruchomiony ani gotowy, a zaczyna kopać, gdy tylko będzie.',
    fr_FR:
      "Stratum V2 démarre désormais et indique ce qu'il attend lorsque Bitcoin n'est pas installé, démarré ou prêt, puis commence à miner dès qu'il l'est.",
  },
  migrations: {
    up: async ({ effects }) => {
      await legacyJdc
        .update(effects, async (config) => {
          if (!config) return null
          const next = without(config, jdcHostKeys)
          const provider = legacyProvider.safeParse(
            config.template_provider_type,
          ).data
          if (!provider) return next

          const ipc = provider.BitcoinCoreIpc
          const network = legacyNetwork.safeParse(ipc.network).data
          if (network)
            await storeJson.merge(effects, { bitcoinNetwork: network })
          return {
            ...next,
            template_provider_type: {
              ...provider,
              BitcoinCoreIpc: without(ipc, ipcHostKeys),
            },
          }
        })
        .catch(leaveMalformedToml)
      await legacyTranslator
        .update(
          effects,
          (config) => config && without(config, translatorHostKeys),
        )
        .catch(leaveMalformedToml)
    },
    down: IMPOSSIBLE,
  },
})
