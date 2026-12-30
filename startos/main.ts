import { utils, type T } from '@start9labs/start-sdk'
import { manifest as bitcoinManifest } from 'bitcoin-core-startos/startos/manifest'
import { stat } from 'fs/promises'
import { dependencies, ipcReplayId, raiseIpcTask } from './dependencies'
import { jdcToml } from './fileModels/jdcToml'
import { storeJson } from './fileModels/storeJson'
import { translatorToml } from './fileModels/translatorToml'
import { i18n } from './i18n'
import { sdk } from './sdk'
import {
  bitcoindIpcMount,
  bitcoindSocketName,
  bitcoinNetworks,
  testnetIpcVersions,
  testnetRegistryUrl,
  jdcEnv,
  jdcPort,
  type BitcoinNetwork,
  isRoutedThroughJdc,
  readWatchedToml,
  reservedExtranonceSize,
  rewardAddressFromScript,
  stratumPort,
  translatorEnv,
} from './utils'

// The testnet4 package shares the mainnet package's `main` volume layout.
type BitcoinManifest = Omit<typeof bitcoinManifest, 'id'> & {
  id: (typeof bitcoinNetworks)[BitcoinNetwork]['dependencyId']
}

async function bitcoinReady(effects: T.Effects, network: BitcoinNetwork) {
  const id = bitcoinNetworks[network].dependencyId
  const deps = await dependencies.check(effects, [id])
  const notReady = (message: string) => ({
    result: 'failure' as const,
    message,
  })
  const testnetSetup = () =>
    i18n(
      'Add the registry ${url} in System → Registries, then install or update Bitcoin (testnet4): ${v31} or later on 31.x, or ${v32} or later',
      { ...testnetIpcVersions, url: testnetRegistryUrl },
    )
  if (!deps.installedSatisfied(id)) {
    return notReady(
      network === 'mainnet' ? i18n('Install Bitcoin.') : testnetSetup(),
    )
  }
  if (!deps.installedVersionSatisfied(id)) {
    return notReady(
      network === 'mainnet'
        ? i18n('Update Bitcoin to a version with IPC support.')
        : testnetSetup(),
    )
  }
  if (!deps.runningSatisfied(id)) {
    return notReady(i18n('Start Bitcoin.'))
  }
  const ipcTask = deps.infoFor(id).result.tasks[ipcReplayId(network)]
  if (!ipcTask) {
    // Dismissed: the user must still enable IPC, so put the prompt back.
    await raiseIpcTask(effects, network)
    return notReady(i18n('Waiting for Bitcoin to be ready.'))
  }
  if (ipcTask.active) {
    return notReady(i18n("Complete Bitcoin's task to enable IPC."))
  }
  if (!deps.satisfied(id)) {
    return notReady(i18n('Waiting for Bitcoin to be ready.'))
  }
  return { result: 'success' as const, message: i18n('Bitcoin is ready') }
}

export const main = sdk.setupMain(async ({ effects }) => {
  console.info('Starting Stratum V2!')

  const mode = await storeJson.read((s) => s.mode).const(effects)
  const translatorSnapshot = await readWatchedToml(translatorToml, effects)
  if (!mode || !translatorSnapshot?.config.upstreams.length) {
    throw new Error('Stratum V2 is not configured — run the Configure action.')
  }
  const { config: translator, source: translatorSource } = translatorSnapshot

  const data = sdk.Mounts.of().mountVolume({
    volume: sdk.volumes.main,
    subpath: null,
    mountpoint: '/data',
    readonly: false,
  })

  // The translator never needs Bitcoin's socket, so it runs in a subcontainer
  // without that mount; subcontainers share one network namespace.
  const withTranslator = (context: T.Effects) =>
    sdk.Daemons.of(context).addDaemon('translator', {
      subcontainer: sdk.SubContainer.of(
        context,
        { imageId: 'sv2' },
        data,
        'translator-sub',
      ),
      exec: {
        fn: async (subcontainer, signal) => {
          // Launch with the same upstreams the route check saw.
          const config = '/tmp/translator.toml'
          await subcontainer.writeFile(config, translatorSource, { signal })
          signal.throwIfAborted()
          return {
            command: ['/app/translator_sv2', '-c', config] as const,
            cwd: '/app',
            env: translatorEnv,
          }
        },
      },
      ready: {
        display: i18n('Stratum Server'),
        gracePeriod: 15_000,
        fn: () =>
          sdk.healthCheck.checkPortListening(effects, stratumPort, {
            successMessage: i18n('The Stratum server is ready'),
            errorMessage: i18n('The Stratum server is not ready'),
          }),
      },
      // Monitoring stays available while the translator waits for an upstream.
      requires: [],
    })

  if (mode === 'pool') return withTranslator(effects)

  if (!isRoutedThroughJdc(translator)) {
    throw new Error(
      i18n(
        'Run Configure to route sovereign mining through the local JD Client.',
      ),
    )
  }

  const jdc = (await readWatchedToml(jdcToml, effects))?.config
  const rewardScript = jdc?.coinbase_reward_script
  if (!rewardScript) {
    throw new Error('Stratum V2 is not configured — run the Configure action.')
  }
  const network = await storeJson.read((s) => s.bitcoinNetwork).const(effects)
  if (!network) {
    throw new Error('Stratum V2 is not configured — run the Configure action.')
  }
  const { dependencyId, socketLink, addressPattern } = bitcoinNetworks[network]
  const rewardAddress = rewardAddressFromScript(rewardScript)
  if (rewardAddress !== undefined && !addressPattern.test(rewardAddress)) {
    throw new Error(
      i18n(
        'Run Configure and enter a reward address for the selected Bitcoin network.',
      ),
    )
  }

  const extranonceSize = reservedExtranonceSize(
    jdc.reserved_downstream_rollable_extranonce_size,
    translator,
  )

  const bitcoinSocket = `${bitcoindIpcMount}/${bitcoindSocketName}`
  const bitcoinIpc = sdk.Mounts.of().mountDependency<BitcoinManifest>({
    dependencyId,
    volumeId: 'main',
    subpath: 'ipc',
    mountpoint: bitcoindIpcMount,
    readonly: true,
  })

  return sdk.Daemons.dynamic(effects, async ({ effects: context }) => {
    const bitcoinStarted = await utils.Watchable.combine(
      context,
      [sdk.getStatus(context, { packageId: dependencyId })],
      ([status]) => status?.started ?? null,
    ).const()
    const jdcSub = sdk.SubContainer.of(
      context,
      { imageId: 'sv2' },
      data,
      'jdc-sub',
    )

    return withTranslator(context)
      .addHealthCheck('bitcoin', {
        ready: {
          display: i18n('Bitcoin'),
          fn: () => bitcoinReady(effects, network),
        },
        requires: [],
      })
      .addOneshot('link-ipc-socket', {
        subcontainer: jdcSub,
        exec: {
          command: [
            'sh',
            '-c',
            `mkdir -p "$(dirname "${socketLink}")" && ln -sfn "${bitcoinSocket}" "${socketLink}"`,
          ],
          user: 'root',
        },
        // Rebind IPC even when a Bitcoin restart falls between health polls.
        uses: bitcoinStarted,
        requires: ['bitcoin'],
      })
      .addDaemon('jdc', {
        subcontainer: jdcSub,
        exec: {
          fn: async (subcontainer, signal) => {
            // A JD Client retry must bind Bitcoin's current IPC directory.
            await subcontainer.mount(bitcoinIpc)
            signal.throwIfAborted()
            const socket = await stat(await subcontainer.subpath(bitcoinSocket))
            if (!socket.isSocket()) {
              throw new Error(
                `Expected a Bitcoin IPC socket at ${bitcoinSocket}`,
              )
            }
            return {
              command: ['/app/jd_client_sv2', '-c', '/data/jdc.toml'] as const,
              cwd: '/app',
              env: {
                ...jdcEnv(network, extranonceSize),
                // A daemon launch must use the checked payout despite concurrent edits.
                JDC__COINBASE_REWARD_SCRIPT: rewardScript,
              },
            }
          },
        },
        ready: {
          display: i18n('Job Declaration Client'),
          gracePeriod: 30_000,
          fn: () =>
            sdk.healthCheck.checkPortListening(effects, jdcPort, {
              successMessage: i18n('The Job Declaration Client is ready'),
              errorMessage: i18n('The Job Declaration Client is not ready'),
            }),
        },
        requires: ['link-ipc-socket'],
      })
  })
})
