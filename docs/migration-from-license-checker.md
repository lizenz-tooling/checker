# Migrating from license-checker to @lizenz/checker 1.0.0

This guide covers a **direct migration** from Dav Glass' original **`license-checker`**. No intermediate migration to
`license-checker-rseidelsohn` is required. If you use that fork, follow its dedicated
[6.0.0-to-1.0.0 migration path](migration-from-license-checker-rseidelsohn.md) instead.

The installed command stays **`license-checker`**, but this is not a completely transparent package replacement. You'll
need to upgrade the runtime, rename two options, review package selectors, and adapt library integrations and CI error
handling (if needed).

## 1. Upgrade the runtime and replace the dependency

Use **Node.js >=24 and npm >=11**, including in CI, Docker images and developer tooling. The original package did not
declare these minimums. You can scan an older application's installed packages with the checker on a newer runtime;
the minimum is for the checker process, but validate any separate installation environment you use.

For a local development dependency:

```sh
npm uninstall license-checker
npm install --save-dev --save-exact @lizenz/checker@1
```

Keep the dependency in its existing dependency section if it is part of your application's runtime. Commit the updated
manifest and lockfile, and use the updated lockfile in CI. Do not retain both packages as providers of the same local
`license-checker` binary.

For a global installation:

```sh
npm uninstall --global license-checker
npm install --global @lizenz/checker@1
```

An npm script can continue invoking `license-checker`. Replace `npx license-checker` with:

```sh
npx @lizenz/checker@1 --json
```

For explicit binary selection:

```sh
npm exec --package=@lizenz/checker@1 -- license-checker --json
```

Update cached global installs, CI actions, shell wrappers and container installation steps. `npx license-checker`
continues to select the old package; the unchanged executable name does not redirect that package lookup.

## 2. Migrate CLI flags and configuration

| Original option                                                      | 1.0.0 option / action                                                                                    |
| -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `--exclude`                                                          | Rename to `--excludeLicenses`; API `exclude` becomes `excludeLicenses` too                               |
| `--packages`                                                         | Rename to `--includePackages`; API `packages` becomes `includePackages` too                              |
| `--direct`                                                           | Still selects direct dependencies in the CLI; deprecated, prefer `--depth=0`                             |
| `--customFormat`                                                     | No longer accepted as a CLI option; use `--customPath format.json`. API `customFormat` remains supported |
| `--production`, `--development`, `--start`                           | Retained; review the resulting scan against the new dependency reader                                    |
| `--unknown`, `--onlyunknown`                                         | Retained; an empty unknown-only scan now makes the CLI fail                                              |
| `--json`, `--csv`, `--csvComponentPrefix`, `--markdown`, `--summary` | Retained; check report differences below                                                                 |
| `--out`, `--files`, `--relativeLicensePath`                          | Retained; check file-output differences below                                                            |
| `--customPath`                                                       | Retained; existing custom-format JSON can be reused, subject to metadata differences below               |
| `--failOn`, `--onlyAllow`                                            | Retained, with semicolon-separated lists and the historic matching rules                                 |
| `--excludePackages`, `--excludePrivatePackages`                      | Retained; package selectors now match more broadly                                                       |
| `--color`, `--help` / `-h`, `--version` / `-v`                       | Retained; help stream and color rendering change; version still exits 1                                  |

For example:

```sh
# Before
license-checker --exclude 'MIT,ISC' --packages 'react@18.2.0;react-dom@18.2.0' --json

# After replacing the installed package
license-checker --excludeLicenses 'MIT,ISC' --includePackages 'react@18.2.0;react-dom@18.2.0' --json
```

Old names are not compatibility aliases. The new CLI rejects unknown options with exit status 1; the original silently
ignored some of them. Library options do not receive equivalent unknown-key validation, so unrenamed properties in
JavaScript can silently stop filtering. Use the supplied TypeScript types where possible.

Use full option names. Adding `excludeLicenses` alongside other `exclude…` flags makes old abbreviations ambiguous;
do not depend on argument-parser prefix guessing.

The original CLI treated `direct` as a boolean: numeric forms such as `--direct=1` and `--direct=2` also selected only
direct dependencies. The new CLI interprets those values as numeric depth and scans more levels. Replace them with
`--depth=0` to preserve the old observed scope. `--direct=false` / `--no-direct` remain unrestricted.

If migrating from an original release older than 17.0.0, also change comma-separated `failOn` / `onlyAllow` lists to
quoted semicolon-separated lists, for example `--onlyAllow 'MIT;ISC'`. This separator change already existed in 25.0.1.

### Package selectors and combined filters

The original `packages` and `excludePackages` matched exact `name@version` identifiers. The new `includePackages` and
`excludePackages` accept bare names and string prefixes of versioned identifiers:

- `react` matches all reported versions of `react`, without also matching `react-dom`.
- `react@18` matches version strings starting with `18`, not a semver major range.
- `@scope/pkg` matches that scoped package.
- `pkg@1.2.3` is still a prefix, so it can also match `pkg@1.2.30` and prerelease suffixes.

This makes old exclusions such as `--excludePackages 'internal-1;internal-2'` effective where the original could leave
them unapplied. Audit short selectors, allow-lists and complete-version selectors for unwanted matches. If you need
strict version identity, filter the returned map by exact keys in your own integration. Report filtering does not prune
the excluded package's dependency subtree.

When both original `packages` and `excludePackages` were supplied, the exclusion pass rebuilt its result from the
license-filtered set, potentially discarding the inclusion restriction. The new package applies inclusion and exclusion
in sequence, so exclusions narrow the included set. Check scripts that supply both options.

License exclusion retains SPDX/literal matching and unknown-license visibility, but now uses updated SPDX data and
the fork's BSD expansion. In particular, recheck `BSD` exclusions against concrete BSD identifiers. Policies still run
after report filters; read the [matching rules](migration-compatibility.md#lists-package-selectors-and-license-policies)
before treating `onlyAllow` as a full SPDX expression evaluator.

### Additional capabilities

These are additions relative to the original, not required replacements for existing options:

| Option                                                | Purpose                                                                                           |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `--depth N`                                           | Set scan depth explicitly; 0 means root plus direct dependencies, 1 adds another dependency level |
| `--includeLicenses 'MIT,ISC'`                         | Include matching licenses while retaining unknown entries for review                              |
| `--onlyAllowExact 'MIT;ISC'`                          | Require each reported license to match a complete entry                                           |
| `--excludePackagesStartingWith '@internal/;company-'` | Exclude package-name prefixes                                                                     |
| `--relativeModulePath`                                | Make module `path` values relative to `start`                                                     |
| `--nopeer`                                            | Skip peer dependencies                                                                            |
| `--clarificationsFile file.json`                      | Override package-specific license information using version/range keys                            |
| `--clarificationsMatchAll`                            | Reject unused clarification entries                                                               |
| `--limitAttributes 'licenses,repository'`             | Restrict fields before formatting                                                                 |
| `--plainVertical`                                     | Produce a combined plain text license report                                                      |

`--angularCli` is also accepted but deprecated. A retained historic spelling mismatch makes it select tree output;
use `--plainVertical` for the intended license-text format.

## 3. Migrate JavaScript and TypeScript integrations

The package provides **ES module named exports**, with no default export or CommonJS `require` export condition.
Replace the old CommonJS integration:

```js
const checker = require('license-checker');
checker.init({ start: process.cwd(), exclude: 'MIT,ISC' }, (error, modules) => {
	// ...
});
```

with the promise API in an ES module (`.mjs`, or a project with `"type": "module"`):

```js
import { runLicenseCheck } from '@lizenz/checker';

try {
	const modules = await runLicenseCheck({
		start: process.cwd(),
		excludeLicenses: 'MIT,ISC',
		depth: 0,
	});
	console.log(JSON.stringify(modules, null, 2));
} catch (error) {
	console.error(error);
	process.exitCode = 1;
}
```

A CommonJS application can retain its module system and use dynamic import inside an async function:

```js
async function checkLicenses() {
	const { runLicenseCheck } = await import('@lizenz/checker');
	return runLicenseCheck({ start: process.cwd() });
}

checkLicenses().then(
	modules => console.log(modules),
	error => {
		console.error(error);
		process.exitCode = 1;
	}
);
```

The callback API remains available as a **deprecated named export** (but it's absolutely recommended not to use this, as
it will be removed in a future release):

```js
import { init } from '@lizenz/checker';

init({ start: process.cwd() }, (error, modules) => {
	if (error) {
		console.error(error);
		process.exitCode = 1;
		return;
	}
	console.log(modules);
});
```

Important integration changes:

- Pass `start` explicitly; API calls do not apply the CLI's current-directory default.
- `runLicenseCheck` returns `Promise<ModuleInfos>`. `init` still returns `void`, so do not `await init(...)`.
- Policy violations used to call `process.exit(1)` inside the library. They now reject the promise or call the callback
  with an error and `{}`. Catch/handle that error and choose your application's status explicitly.
- Numeric `depth` is honored by both entry points. API `direct: true` now means direct dependencies, `false` means
  unrestricted, and a number aliases `depth`. The original API passed raw `direct` to `read-installed`, unlike its CLI;
  use explicit `depth: 0` rather than assuming old boolean API calls had the CLI's meaning.
- API `out` and `files` now write reports/copies as part of the call and finish before it resolves. The original API
  did not implement the CLI's file-writing workflow itself. Remove duplicate custom writing if you adopt these options.
- Import the generated types `LicenseCheckOptions`, `CustomFormat`, `CustomFormatValue`, `KnownModuleInfo`, `ModuleInfo`
  and `ModuleInfos` from the package root. `licenses` may be a string or an array; fields can be absent.
- Only `init` and `runLicenseCheck` are runtime exports. `print`, `asTree`, `asSummary`, `asCSV`, `asMarkDown`,
  `parseJson` and `asFiles` are gone. Use the CLI or `out`/`files` for supported output modes, `JSON.stringify` for
  JSON, Node's filesystem/JSON APIs for configuration, or maintain your own renderer. No public renderer replacement is
  exported.
- Deep imports such as `license-checker/lib/args` or `/lib/license` have no supported counterpart. The new `exports`
  map exposes only the package root; importing `@lizenz/checker/dist/...` is also blocked.

## 4. Review reports and license detection

The main data shape remains a sorted object keyed by `name@version`, with optional license, repository, publisher,
path, license-file and notice metadata. Root-package inclusion, private-package `UNLICENSED` marking and guessed `*`
markers remain. CSV's default columns stay `"module name","license","repository"`.

Expect these visible differences:

- CLI JSON is indented with **four** spaces instead of two. Parse JSON for comparison and regenerate text snapshots.
- Default Markdown entries now start with `- `; custom Markdown list spacing also changes.
- Tree colors/styles and handling of scoped names differ. Disable colors for automated consumers and avoid parsing
  trees.
- License detection adds Apache version recognition (for example text can become `Apache-2.0*` rather than `Apache*`),
  Hippocratic/Parity recognition, additional public-domain spellings and explicit `UNLICENSED` recognition. Updated SPDX
  dependencies can recognize identifiers the old version could not. Recheck exact-string policy lists and snapshots.
- Candidate license files additionally include `MIT-LICENSE`. URL-like README content is treated more selectively as a
  custom license, avoiding some unrelated links. Conversely, an existing `Custom: …` result is no longer replaced merely
  because another license file can be read; the original did recheck custom values. Review custom-license packages.
- Dependency reading uses Arborist and current package metadata normalization. Installed layout, peer/optional
  dependencies, linked packages and absolute paths may differ from the original reader's results. Rebaseline on the same
  installed tree.
- Metadata is not guaranteed identical. For example, the current inherited collector can omit the author's `url` when
  there was no earlier package URL, whereas the original populated it. Custom fields are filled after collected data,
  so defaults do not necessarily override populated metadata as they could in the original. Check custom-format reports.
- Summary rendering should be rechecked for legacy array-valued licenses: the current implementation counts array
  objects by identity before rendering, unlike the original's string-keyed aggregation. Equal arrays can therefore be
  undercounted.

Custom-format files remain useful; they are not strict output schemas. See the shared reference for optional fields,
copyright/license-text collection, `false` toggles and field projection.

### File-output changes

The original CLI gave `--files` precedence over `--out` and suppressed the normal report when copying files. The new CLI
can copy licenses **and** write a report together; `--files` alone also prints the normal report. Redirect stdout or add
`--out` if your workflow previously expected silence.

Formatted `licenseFile` values may now point to copied files rather than source files when `--files` is used. Relative
paths depend on the scan root, working directory and report location; verify the
[path rules](migration-compatibility.md#output-custom-formats-and-file-paths) before combining flags. Original source
license files are copied even if a clarification changes the reported license text; notices are not copied
automatically.

## 5. Update automation and debug settings

Replace `DEBUG='license-checker:*'` (or `license-checker*`) with `DEBUG='@lizenz/checker:*'`. The individual namespaces
are `@lizenz/checker:error` and `@lizenz/checker:log`. Debug logs can appear on stdout, so disable them for JSON
pipelines.

`--help` now writes to stdout instead of stderr and still exits 0. `--version` still writes to stderr and exits **1**;
do not use it as a successful health check. Unknown options now exit 1. Scan failures, empty unknown-only results and
write failures now exit 1 without a normal result report; the original could log a scan error, emit data and still exit
0.
Do not treat every nonzero result from `--onlyunknown` as proof that an unknown license was found: no matching packages
also causes an error. For that distinction, scan JSON without `--onlyunknown` and inspect the license values yourself.

## Rollout checklist

1. Capture the old parsed report and exit status on a representative installed tree before uninstalling it.
2. Upgrade Node/npm and replace the dependency, lockfile, global installation and explicit `npx` package references.
3. Rename `exclude`/`packages` everywhere, including programmatic options, wrappers and CI arguments. Replace CLI
   `customFormat` with `customPath`, and use explicit depth rather than boolean API assumptions.
4. Compare package keys and parsed license/metadata values. Account for the checker's changed own development
   dependencies; a `--production` comparison can help isolate application runtime packages. Investigate missing/new
   packages and licenses.
5. Exercise a successful policy, an intentional violation, a package exclusion, a no-match unknown scan and a write
   failure. Verify promise/callback errors, stdout/stderr handling and CI exit status.
6. Open each consumed CSV/Markdown/text report, check custom fields and all referenced/copied license files, then update
   reviewed snapshots. Validate configuration JSON independently; inherited parsing is not strict for every malformed
   file.
7. Remove old deep imports, helper usage and debug namespaces, and run your integration checks before rollout.
