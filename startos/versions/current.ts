import {
  FileHelper,
  IMPOSSIBLE,
  TOML,
  VersionInfo,
  z,
} from '@start9labs/start-sdk'
import { jdcToml } from '../fileModels/jdcToml'
import { translatorToml } from '../fileModels/translatorToml'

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

export const current = VersionInfo.of({
  version: '0.9.2:4',
  releaseNotes: {
    en_US:
      'Stratum V2 now starts and reports what it is waiting for when Bitcoin is not installed, running or ready, then begins mining once it is. The Bitcoin Network setting is removed: Stratum V2 mines with your mainnet Bitcoin node. If you used a test-network reward address, enter a mainnet address in Configure to resume mining.',
    es_ES:
      'Stratum V2 ahora se inicia e indica qué está esperando cuando Bitcoin no está instalado, en ejecución o listo, y empieza a minar en cuanto lo está. Se elimina el ajuste Red de Bitcoin: Stratum V2 mina con tu nodo Bitcoin de mainnet. Si usabas una dirección de recompensa de una red de pruebas, introduce una dirección de mainnet en Configurar para reanudar el minado.',
    de_DE:
      'Stratum V2 startet jetzt und zeigt an, worauf es wartet, wenn Bitcoin nicht installiert, gestartet oder bereit ist, und beginnt mit dem Mining, sobald es so weit ist. Die Einstellung Bitcoin-Netzwerk entfällt: Stratum V2 mint mit deinem Mainnet-Bitcoin-Node. Falls du eine Belohnungsadresse aus einem Testnetz verwendet hast, gib unter Konfigurieren eine Mainnet-Adresse ein, um das Mining fortzusetzen.',
    pl_PL:
      'Stratum V2 uruchamia się teraz i pokazuje, na co czeka, gdy Bitcoin nie jest zainstalowany, uruchomiony ani gotowy, a zaczyna kopać, gdy tylko będzie. Usunięto ustawienie Sieć Bitcoin: Stratum V2 kopie z użyciem twojego węzła Bitcoin w sieci mainnet. Jeśli używasz adresu nagrody z sieci testowej, wpisz adres sieci mainnet w akcji Konfiguruj, aby wznowić kopanie.',
    fr_FR:
      "Stratum V2 démarre désormais et indique ce qu'il attend lorsque Bitcoin n'est pas installé, démarré ou prêt, puis commence à miner dès qu'il l'est. Le réglage Réseau Bitcoin est supprimé : Stratum V2 mine avec votre nœud Bitcoin mainnet. Si vous utilisiez une adresse de récompense d'un réseau de test, saisissez une adresse mainnet dans Configurer pour reprendre le minage.",
  },
  migrations: {
    up: async ({ effects }) => {
      await legacyJdc
        .update(effects, (config) => {
          if (!config) return null
          const next = without(config, jdcHostKeys)
          const provider = legacyProvider.safeParse(
            config.template_provider_type,
          ).data
          if (!provider) return next

          const ipc = provider.BitcoinCoreIpc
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
