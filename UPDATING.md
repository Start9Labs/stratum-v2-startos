# Updating the upstream version

Upstream is [stratum-mining/sv2-apps](https://github.com/stratum-mining/sv2-apps), the Stratum Reference Implementation. It publishes an official multi-arch image per application on Docker Hub under the `stratumv2` namespace, tagged with the release tag; this package pulls two of them — `translator_sv2` and `jd_client_sv2` — and combines them into one image.

## Determining the upstream version

Fetch the latest release tag:

```sh
gh release view -R stratum-mining/sv2-apps --json tagName -q .tagName
```

The current pin is the tag on both `FROM` lines in `Dockerfile`. Confirm both images carry that tag before bumping — they are published together, but a release that fails to push one of them would break the build:

```sh
for i in translator_sv2 jd_client_sv2; do
  curl -s "https://hub.docker.com/v2/repositories/stratumv2/$i/tags/<tag>" | jq -r '.name // "missing"'
done
```

## Applying the bump

1. Set the new tag on both `FROM` lines in `Dockerfile`, and set `version` in `startos/versions/current.ts` to `<upstream>:0`.
2. **Diff the config schema.** Upstream moves fields between releases without deprecation. Host settings are passed as environment variables (`translatorEnv` and `jdcEnv` in `startos/utils.ts`) and mining settings live in the TOML models (`startos/fileModels/`), so check both against the new structs; if the new release needs changes to saved config, migrate the TOMLs on upgrade. The authority is the serde structs, not the example configs:

   - `miner-apps/translator/src/lib/config.rs` — `TranslatorConfig`, `Upstream`, `DownstreamDifficultyConfig`
   - `miner-apps/jd-client/src/lib/config.rs` — `JobDeclaratorClientConfig`, `Upstream`
   - `stratum-apps/src/tp_type.rs` — `TemplateProviderType`

3. If the Bitcoin Core versions upstream accepts have moved, update `versionRange` in `startos/dependencies.ts` to match. The IPC version is the installed Bitcoin's Core major version (`bitcoinCoreMajor` in `startos/utils.ts`); once upstream detects it itself, drop `JDC__TEMPLATE_PROVIDER_TYPE__BITCOINCOREIPC__VERSION`.
4. **Keep the payout app-editable.** Before enabling writes through the app's settings API, verify the JD Client checks the payout network both at startup and on settings writes, then remove the launch-time `JDC__COINBASE_REWARD_SCRIPT` in `startos/main.ts`. The API cannot change a setting supplied in the environment.
