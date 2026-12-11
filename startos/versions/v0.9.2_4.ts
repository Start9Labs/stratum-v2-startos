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
import { bitcoinNetworkSchema } from '../utils'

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
const legacyProvider = z.looseObject({ BitcoinCoreIpc: tomlObject })

const without = (value: Record<string, unknown>, keys: string[]) =>
  Object.fromEntries(
    Object.entries(value).filter(([key]) => !keys.includes(key)),
  )

function leaveMalformedToml(error: unknown) {
  if (!(error instanceof TOML.TomlError)) throw error
}

export const v_0_9_2_4 = VersionInfo.of({
  version: '0.9.2:4',
  releaseNotes: {
    en_US:
      'Stratum V2 now starts and reports what it is waiting for when Bitcoin is not installed, running or ready, then begins mining once it is. Bitcoin Network now offers Mainnet and Testnet4, which uses the separate Bitcoin (testnet4) service; a service set to Signet or Regtest now uses Mainnet. The reward address must belong to the selected network: if it does not, enter one in Configure to resume mining.',
    es_ES:
      'Stratum V2 ahora se inicia e indica qué está esperando cuando Bitcoin no está instalado, en ejecución o listo, y empieza a minar en cuanto lo está. Red de Bitcoin ahora ofrece Mainnet y Testnet4, que usa el servicio aparte Bitcoin (testnet4); un servicio configurado en Signet o Regtest pasa a usar Mainnet. La dirección de recompensa debe pertenecer a la red seleccionada: si no es así, introduce una en Configurar para reanudar el minado.',
    de_DE:
      'Stratum V2 startet jetzt und zeigt an, worauf es wartet, wenn Bitcoin nicht installiert, gestartet oder bereit ist, und beginnt mit dem Mining, sobald es so weit ist. Bitcoin-Netzwerk bietet jetzt Mainnet und Testnet4, das den separaten Dienst Bitcoin (testnet4) nutzt; ein auf Signet oder Regtest eingestellter Dienst nutzt jetzt Mainnet. Die Belohnungsadresse muss zum gewählten Netzwerk gehören: Andernfalls gib unter Konfigurieren eine passende ein, um das Mining fortzusetzen.',
    pl_PL:
      'Stratum V2 uruchamia się teraz i pokazuje, na co czeka, gdy Bitcoin nie jest zainstalowany, uruchomiony ani gotowy, a zaczyna kopać, gdy tylko będzie. Sieć Bitcoin oferuje teraz Mainnet i Testnet4, który korzysta z osobnej usługi Bitcoin (testnet4); usługa ustawiona na Signet lub Regtest używa teraz Mainnet. Adres nagrody musi należeć do wybranej sieci: jeśli nie należy, wpisz właściwy w akcji Konfiguruj, aby wznowić kopanie.',
    fr_FR:
      "Stratum V2 démarre désormais et indique ce qu'il attend lorsque Bitcoin n'est pas installé, démarré ou prêt, puis commence à miner dès qu'il l'est. Réseau Bitcoin propose désormais Mainnet et Testnet4, qui utilise le service distinct Bitcoin (testnet4) ; un service réglé sur Signet ou Regtest utilise désormais Mainnet. L'adresse de récompense doit appartenir au réseau sélectionné : sinon, saisissez-en une dans Configurer pour reprendre le minage.",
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
          if (ipc.network !== undefined) {
            await storeJson.merge(effects, {
              bitcoinNetwork: bitcoinNetworkSchema.parse(ipc.network),
            })
          }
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
