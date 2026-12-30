import { defaultJdcSignature, jdcToml } from '../fileModels/jdcToml'
import { storeJson } from '../fileModels/storeJson'
import {
  defaultAggregateChannels,
  defaultExtranonce2Size,
  defaultMinHashrateThs,
  hashesPerTerahash,
  translatorToml,
} from '../fileModels/translatorToml'
import { i18n } from '../i18n'
import { requireConfigureReplayId } from '../init/taskRequireConfigure'
import { sdk } from '../sdk'
import {
  defaultSharesPerMinute,
  jdcAuthorityPublicKey,
  jdcHost,
  jdcPort,
  bitcoinNetworks,
  defaultBitcoinNetwork,
  type BitcoinNetwork,
  isCompatibleUserIdentity,
  printableAsciiCharacter,
  rewardAddressFromScript,
  withoutLegacyJdcCredentials,
  withoutTranslatorUpstreamAliases,
} from '../utils'

const { InputSpec, Value, Variants } = sdk

// Each regex carries its field's length: the SDK enforces `patterns` server-side, but not `maxLength`.
const patterns = {
  poolAddress: {
    regex: '^([A-Za-z0-9.-]{1,253}|\\[?[0-9A-Fa-f:.]{2,45}\\]?)$',
    description: i18n('Must be a hostname or IP address, without a port.'),
  },
  poolAuthorityPubkey: {
    regex: '^[1-9A-HJ-NP-Za-km-z]{51}$',
    description: i18n(
      'Must be a Stratum V2 authority public key: 51 base58 characters.',
    ),
  },
  // Either network's form; the save checks it against the selected network.
  coinbaseRewardAddress: {
    regex: Object.values(bitcoinNetworks)
      .map(({ addressPattern }) => addressPattern.source)
      .join('|'),
    description: i18n('Must be a Bitcoin address on the selected network.'),
  },
  jdcSignature: {
    regex: `^${printableAsciiCharacter}{1,32}$`,
    description: i18n('Must be at most 32 printable ASCII characters.'),
  },
  username: {
    regex: '^[!#-\\[\\]-~]{1,255}$',
    description: i18n(
      'Must be at most 255 printable ASCII characters, with no spaces, quotes or backslashes.',
    ),
  },
}

function check(field: keyof typeof patterns, value: string) {
  if (!new RegExp(patterns[field].regex).test(value)) {
    throw new Error(patterns[field].description)
  }
}

const poolFields = {
  poolAddress: Value.text({
    name: i18n('Pool Address'),
    description: i18n('Hostname or IP of the Stratum V2 pool, without a port.'),
    required: true,
    default: null,
    placeholder: 'pool.example.com',
    maxLength: 253,
    patterns: [patterns.poolAddress],
  }),
  poolPort: Value.number({
    name: i18n('Pool Port'),
    description: i18n("The pool's Stratum V2 port, not its SV1 port."),
    required: true,
    default: 34254,
    integer: true,
    min: 1,
    max: 65535,
  }),
  poolAuthorityPubkey: Value.text({
    name: i18n('Pool Authority Public Key'),
    description: i18n(
      'Published by the pool alongside its Stratum V2 address. The connection uses it to verify that it reached that pool.',
    ),
    required: true,
    default: null,
    maxLength: 51,
    patterns: [patterns.poolAuthorityPubkey],
  }),
  removeIncompatibleFailovers: Value.toggle({
    name: i18n('Remove Incompatible Failover Pools'),
    description: i18n(
      'Remove only failover pools whose usernames contain characters outside printable ASCII.',
    ),
    default: false,
  }),
}

const bitcoinNetwork = Value.select({
  name: i18n('Bitcoin Network'),
  description: i18n(
    'The network your Bitcoin node runs on.\n- Mainnet: the real Bitcoin network, using the Bitcoin service\n- Testnet4: the public test network, whose coins have no value, using the separate Bitcoin (testnet4) service',
  ),
  default: defaultBitcoinNetwork,
  values: {
    mainnet: i18n('Mainnet'),
    testnet4: i18n('Testnet4'),
  } satisfies Record<BitcoinNetwork, string>,
})

const coinbaseRewardAddress = Value.text({
  name: i18n('Coinbase Reward Address'),
  description: i18n(
    'Bitcoin address on the selected network that receives the block reward. In Job Declaration with Pool mode this is the solo fallback payout.',
  ),
  required: true,
  default: null,
  patterns: [patterns.coinbaseRewardAddress],
})

const jdcSignature = Value.text({
  name: i18n('Coinbase Signature'),
  description: i18n('Short label embedded in the blocks you mine.'),
  required: true,
  default: defaultJdcSignature,
  maxLength: 32,
  patterns: [patterns.jdcSignature],
})

export const inputSpec = InputSpec.of({
  connection: Value.union({
    name: i18n('Mining Mode'),
    description: i18n(
      '- Pool: mine on an external Stratum V2 pool, which builds the block templates and pays out\n- Solo (Sovereign): mine to your own Bitcoin node, with the block reward paid to your own address\n- Job Declaration with Pool: build block templates from your own Bitcoin node and declare them to a pool, which pays out\nSolo and Job Declaration with Pool require Bitcoin with IPC enabled.',
    ),
    default: 'pool',
    variants: Variants.of({
      pool: {
        name: i18n('Pool'),
        spec: InputSpec.of({ ...poolFields }),
      },
      solo: {
        name: i18n('Solo (Sovereign)'),
        spec: InputSpec.of({
          bitcoinNetwork,
          coinbaseRewardAddress,
          jdcSignature,
        }),
      },
      'jd-pool': {
        name: i18n('Job Declaration with Pool'),
        spec: InputSpec.of({
          ...poolFields,
          jdsPort: Value.number({
            name: i18n('Job Declaration Server Port'),
            description: null,
            required: true,
            default: 3334,
            integer: true,
            min: 1,
            max: 65535,
          }),
          bitcoinNetwork,
          coinbaseRewardAddress,
          jdcSignature,
        }),
      },
    }),
  }),
  username: Value.text({
    name: i18n('Username / Worker'),
    description: i18n(
      'Identity sent upstream, often your payout address or pool username in the form address.worker. Any label works in Solo mode.',
    ),
    required: true,
    default: null,
    maxLength: 255,
    patterns: [patterns.username],
  }),
  minHashrateThs: Value.number({
    name: i18n('Starting Hashrate Estimate (TH/s)'),
    description: i18n(
      'Initial per-miner hashrate hint for vardiff. Difficulty auto-adjusts from here.',
    ),
    required: true,
    default: defaultMinHashrateThs,
    integer: false,
    min: 0,
  }),
  sharesPerMinute: Value.number({
    name: i18n('Shares Per Minute'),
    description: i18n(
      "Vardiff adjusts each miner's difficulty so that it submits about this many shares per minute.",
    ),
    required: true,
    default: defaultSharesPerMinute,
    integer: false,
    min: 1,
  }),
  extranonce2Size: Value.number({
    name: i18n('Extranonce2 Size'),
    description: i18n(
      'Downstream extranonce2 size in bytes. CGminer accepts at most 8.',
    ),
    required: true,
    default: defaultExtranonce2Size,
    integer: true,
    min: 2,
    max: 8,
  }),
  aggregateChannels: Value.toggle({
    name: i18n('Aggregate Channels'),
    description: i18n(
      'Share a single upstream channel across all miners. Enable for pools that require it, such as Braiins and DMND.',
    ),
    default: defaultAggregateChannels,
  }),
})

export type Config = typeof inputSpec._TYPE

type TranslatorConfig = ReturnType<typeof translatorToml.validate>
type JdcConfig = ReturnType<typeof jdcToml.validate>
type JdcConnection = Exclude<Config['connection'], { selection: 'pool' }>

const unset = (v: string | undefined) => v || undefined

async function readConfig() {
  const store = await storeJson.read().once()
  const mode = store?.mode
  const translator = await translatorToml.read().once()
  const primary = translator?.upstreams[0]
  const difficulty = translator?.downstream_difficulty_config
  const common = {
    username: unset(primary?.user_identity),
    minHashrateThs: difficulty
      ? difficulty.min_individual_miner_hashrate / hashesPerTerahash
      : undefined,
    sharesPerMinute: difficulty?.shares_per_minute,
    extranonce2Size: translator?.downstream_extranonce2_size,
    aggregateChannels: translator?.aggregate_channels,
  }

  if (!mode || mode === 'pool') {
    return {
      ...common,
      connection: {
        selection: 'pool' as const,
        value: {
          poolAddress: unset(primary?.address),
          poolPort: primary?.port || undefined,
          poolAuthorityPubkey: unset(primary?.authority_pubkey),
        },
      },
    }
  }

  const jdc = await jdcToml.read().once()
  const jd = {
    bitcoinNetwork: store?.bitcoinNetwork,
    coinbaseRewardAddress: unset(
      rewardAddressFromScript(jdc?.coinbase_reward_script),
    ),
    jdcSignature: jdc?.jdc_signature,
  }
  if (mode === 'solo') {
    return { ...common, connection: { selection: 'solo' as const, value: jd } }
  }

  const jdcPrimary = jdc?.upstreams[0]
  return {
    ...common,
    username: unset(jdcPrimary?.user_identity) ?? common.username,
    connection: {
      selection: 'jd-pool' as const,
      value: {
        ...jd,
        poolAddress: unset(jdcPrimary?.pool_address),
        poolPort: jdcPrimary?.pool_port || undefined,
        poolAuthorityPubkey: unset(jdcPrimary?.authority_pubkey),
        jdsPort: jdcPrimary?.jds_port || undefined,
      },
    },
  }
}

function withPrimaryUpstream<A extends { user_identity: string }>(
  existing: A[],
  primary: A,
  removeIncompatibleFailovers: boolean,
): A[] {
  const [previous, ...fallbacks] = existing
  const compatible = fallbacks.filter(isCompatibleUserIdentity)
  if (!removeIncompatibleFailovers && compatible.length !== fallbacks.length) {
    throw new Error(
      i18n(
        'Correct the failover usernames in the TOML file or enable Remove Incompatible Failover Pools.',
      ),
    )
  }
  return [{ ...previous, ...primary }, ...compatible]
}

export function configuredTranslator(
  input: Config,
  current: TranslatorConfig | null,
): TranslatorConfig {
  const c = input.connection
  const primary =
    c.selection === 'pool'
      ? {
          address: c.value.poolAddress,
          port: c.value.poolPort,
          authority_pubkey: c.value.poolAuthorityPubkey,
        }
      : {
          address: jdcHost,
          port: jdcPort,
          authority_pubkey: jdcAuthorityPublicKey,
        }
  const upstreams = current?.upstreams ?? []
  const saved =
    c.selection === 'pool' || !current
      ? current
      : withoutTranslatorUpstreamAliases(current)
  return translatorToml.validate({
    ...saved,
    downstream_extranonce2_size: Math.trunc(input.extranonce2Size),
    aggregate_channels: input.aggregateChannels,
    downstream_difficulty_config: {
      ...current?.downstream_difficulty_config,
      min_individual_miner_hashrate: Math.round(
        input.minHashrateThs * hashesPerTerahash,
      ),
      shares_per_minute: input.sharesPerMinute,
    },
    // Pool fallback in sovereign modes would bypass the JD Client.
    upstreams: withPrimaryUpstream(
      c.selection === 'pool' ? upstreams : upstreams.slice(0, 1),
      { ...primary, user_identity: input.username },
      c.selection === 'pool' && c.value.removeIncompatibleFailovers,
    ),
  })
}

export function configuredJdc(
  input: Pick<Config, 'username' | 'sharesPerMinute'>,
  c: JdcConnection,
  current: JdcConfig | null,
): JdcConfig {
  const upstreams = current?.upstreams ?? []
  const previous = upstreams[0]
  return jdcToml.validate({
    ...(current && withoutLegacyJdcCredentials(current)),
    shares_per_minute: input.sharesPerMinute,
    mode: c.selection === 'solo' ? 'SOLOMINING' : 'FULLTEMPLATE',
    jdc_signature: c.value.jdcSignature,
    coinbase_reward_script: `addr(${c.value.coinbaseRewardAddress})`,
    upstreams:
      c.selection === 'solo'
        ? []
        : withPrimaryUpstream(
            upstreams,
            {
              authority_pubkey: c.value.poolAuthorityPubkey,
              pool_address: c.value.poolAddress,
              pool_port: c.value.poolPort,
              jds_address:
                previous?.pool_address === c.value.poolAddress
                  ? previous.jds_address || c.value.poolAddress
                  : c.value.poolAddress,
              jds_port: c.value.jdsPort,
              user_identity: input.username,
            },
            c.value.removeIncompatibleFailovers,
          ),
  })
}

export const configure = sdk.Action.withInput(
  'configure',

  async ({ effects }) => ({
    name: i18n('Configure'),
    description: i18n('Set the mining mode and connection details.'),
    warning: null,
    allowedStatuses: 'any',
    group: null,
    visibility: 'enabled',
  }),

  inputSpec,

  readConfig,

  async ({ effects, input }) => {
    const c = input.connection
    check('username', input.username)
    if (c.selection !== 'solo') {
      check('poolAddress', c.value.poolAddress)
      check('poolAuthorityPubkey', c.value.poolAuthorityPubkey)
    }
    if (c.selection !== 'pool') {
      if (
        !bitcoinNetworks[c.value.bitcoinNetwork].addressPattern.test(
          c.value.coinbaseRewardAddress,
        )
      ) {
        throw new Error(patterns.coinbaseRewardAddress.description)
      }
      check('jdcSignature', c.value.jdcSignature)
      // A failed JDC write must leave the active translator route unchanged.
      await jdcToml.update(effects, (current) =>
        configuredJdc(input, c, current),
      )
    }
    await translatorToml.update(effects, (current) =>
      configuredTranslator(input, current),
    )
    await storeJson.merge(effects, {
      mode: c.selection,
      ...(c.selection === 'pool'
        ? {}
        : { bitcoinNetwork: c.value.bitcoinNetwork }),
    })
    await sdk.action.clearTask(effects, requireConfigureReplayId)
  },
)
