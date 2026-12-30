import { configure } from '../actions/configure'
import { jdcToml } from '../fileModels/jdcToml'
import { storeJson } from '../fileModels/storeJson'
import { translatorToml } from '../fileModels/translatorToml'
import { i18n } from '../i18n'
import { sdk } from '../sdk'
import {
  isCompatibleUserIdentity,
  isRoutedThroughJdc,
  leaveMalformedToml,
} from '../utils'

export const requireConfigureReplayId = 'require-configure'

export const taskRequireConfigure = sdk.setupOnInit(async (effects, kind) => {
  if (kind === 'install') {
    await sdk.action.createOwnTask(effects, configure, 'critical', {
      replayId: requireConfigureReplayId,
      reason: i18n(
        'Choose a mining mode and connection details before starting.',
      ),
    })
    return
  }
  const mode = await storeJson.read((store) => store.mode).once()
  if (!mode) return

  const translator = await translatorToml
    .read()
    .once()
    .catch(leaveMalformedToml)
  const jdc =
    mode === 'pool'
      ? null
      : await jdcToml.read().once().catch(leaveMalformedToml)
  // Both apps validate every saved upstream before connecting to any of them.
  const upstreams = [
    ...(translator?.upstreams ?? []),
    ...(jdc?.upstreams ?? []),
  ]
  if (!upstreams.every(isCompatibleUserIdentity)) {
    await sdk.action.createOwnTask(effects, configure, 'critical', {
      replayId: requireConfigureReplayId,
      reason: i18n(
        'Every saved pool username must use printable ASCII. In Configure, update the main username or remove incompatible failover pools.',
      ),
    })
  } else if (
    mode !== 'pool' &&
    translator &&
    !isRoutedThroughJdc(translator.upstreams)
  ) {
    await sdk.action.createOwnTask(effects, configure, 'critical', {
      replayId: requireConfigureReplayId,
      reason: i18n(
        'Run Configure to route sovereign mining through the local JD Client.',
      ),
    })
  }
})
