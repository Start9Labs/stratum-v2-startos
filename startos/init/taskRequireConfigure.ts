import { configure } from '../actions/configure'
import { translatorToml } from '../fileModels/translatorToml'
import { i18n } from '../i18n'
import { sdk } from '../sdk'
import { leaveMalformedToml } from '../utils'

export const requireConfigureReplayId = 'require-configure'

// The apps refuse to start with any other character in a user identity.
const printableAscii = /^[ -~]*$/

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
  const translator = await translatorToml
    .read()
    .once()
    .catch(leaveMalformedToml)
  const username = translator?.upstreams[0]?.user_identity
  if (username && !printableAscii.test(username)) {
    await sdk.action.createOwnTask(effects, configure, 'critical', {
      replayId: requireConfigureReplayId,
      reason: i18n(
        'Your username contains characters that Stratum V2 no longer accepts. Enter one that uses only printable ASCII characters.',
      ),
    })
  }
})
