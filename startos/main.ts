import { manifest as bitcoinManifest } from 'bitcoin-core-startos/startos/manifest'
import { dependencies } from './dependencies'
import { jdcToml } from './fileModels/jdcToml'
import { storeJson } from './fileModels/storeJson'
import { translatorToml } from './fileModels/translatorToml'
import { i18n } from './i18n'
import { sdk } from './sdk'
import {
  bitcoindIpcMount,
  bitcoindSocketName,
  ipcSocketLink,
  jdcPort,
  readWatchedToml,
  stratumPort,
} from './utils'

export const main = sdk.setupMain(async ({ effects }) => {
  console.info('Starting Stratum V2!')

  // The apps read their own TOMLs from /data; reading them here restarts the
  // daemons whenever Configure (or anything else) changes them.
  const mode = await storeJson.read((s) => s.mode).const(effects)
  const translator = await readWatchedToml(translatorToml, effects)
  if (!mode || !translator?.upstreams.length) {
    throw new Error('Stratum V2 is not configured — run the Configure action.')
  }

  if (mode === 'pool') {
    const sub = sdk.SubContainer.of(
      effects,
      { imageId: 'sv2' },
      sdk.Mounts.of().mountVolume({
        volume: sdk.volumes.main,
        subpath: null,
        mountpoint: '/data',
        readonly: false,
      }),
      'translator-sub',
    )

    return sdk.Daemons.of(effects).addDaemon('translator', {
      subcontainer: sub,
      exec: {
        command: ['/app/translator_sv2', '-c', '/data/translator.toml'],
        cwd: '/app',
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
      requires: [],
    })
  }

  await dependencies.check(effects).then((r) => r.throwIfNotSatisfied())

  const jdc = await readWatchedToml(jdcToml, effects)
  if (!jdc?.coinbase_reward_script) {
    throw new Error('Stratum V2 is not configured — run the Configure action.')
  }

  const sub = sdk.SubContainer.of(
    effects,
    { imageId: 'sv2' },
    sdk.Mounts.of()
      .mountVolume({
        volume: sdk.volumes.main,
        subpath: null,
        mountpoint: '/data',
        readonly: false,
      })
      .mountDependency<typeof bitcoinManifest>({
        dependencyId: 'bitcoind',
        volumeId: 'main',
        subpath: 'ipc',
        mountpoint: bitcoindIpcMount,
        readonly: true,
      }),
    'sv2-sub',
  )

  const socketLink = ipcSocketLink(
    jdc.template_provider_type.BitcoinCoreIpc.network,
  )

  return sdk.Daemons.of(effects)
    .addOneshot('link-ipc-socket', {
      subcontainer: sub,
      exec: {
        command: [
          'sh',
          '-c',
          `mkdir -p "$(dirname "${socketLink}")" && ln -sfn "${bitcoindIpcMount}/${bitcoindSocketName}" "${socketLink}"`,
        ],
        user: 'root',
      },
      requires: [],
    })
    .addDaemon('jdc', {
      subcontainer: sub,
      exec: {
        command: ['/app/jd_client_sv2', '-c', '/data/jdc.toml'],
        cwd: '/app',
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
    .addDaemon('translator', {
      subcontainer: sub,
      exec: {
        command: ['/app/translator_sv2', '-c', '/data/translator.toml'],
        cwd: '/app',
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
      requires: ['jdc'],
    })
})
