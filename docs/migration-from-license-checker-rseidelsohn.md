# **DRAFT**: Migrating from license-checker-rseidelsohn 6.0.0 to @lizenz/checker 1.0.0

This guide covers the final step from **`license-checker-rseidelsohn` 6.0.0** to **`@lizenz/checker` 1.0.0**.

**Using a fork version older than 6.0.0?** First upgrade to 6.0.0 and complete the migration documented in the
[license-checker-rseidelsohn project](https://github.com/RSeidelsohn/license-checker-rseidelsohn#readme). Then return
here and proceed with the migration to this package.

If you use Dav Glass' original `license-checker`, use the [direct migration guide](migration-from-license-checker.md).

## 1. Replace the package and executable

For a local development dependency:

```sh
npm uninstall license-checker-rseidelsohn
npm install --save-dev --save-exact @lizenz/checker@1
```

Keep the existing dependency section if your integration needs the package at runtime. Commit the updated manifest and
lockfile and use the new lockfile in CI.

Change npm scripts from:

```json
{
	"scripts": {
		"licenses": "license-checker-rseidelsohn --production --json"
	}
}
```

to:

```json
{
	"scripts": {
		"licenses": "license-checker --production --json"
	}
}
```

The new package installs only **`license-checker`** as npm binary. Update shell wrappers and direct
`node_modules/.bin/...` references. If Dav Glass' original package is also installed, remove that competing provider of
the same executable.

For global installations:

```sh
npm uninstall --global license-checker-rseidelsohn
npm install --global @lizenz/checker@1
license-checker --help
```

Remove an old global `license-checker` installation as well if it conflicts. Replace `npx license-checker-rseidelsohn`
with either of these forms:

```sh
npx @lizenz/checker@1 --production --json
npm exec --package=@lizenz/checker@1 -- license-checker --production --json
```

## 2. Review dependency-depth options

Dependency-depth handling changes between 6.0.0 and 1.0.0. Calls without either `direct` or `depth` continue to scan the
full installed tree. Explicit numeric CLI `--depth=N` retains its meaning: `0` includes root and direct dependencies, `1`
also includes their dependencies, and higher values add levels.

| Existing usage                   | Fork 6.0.0 behavior                                            | @lizenz/checker 1.0.0           | Migration action                                                                                  |
| -------------------------------- | -------------------------------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------- |
| CLI `--direct` / `--direct=true` | Full tree                                                      | Root and direct dependencies    | Remove the flag to preserve the full scan, or use `--depth=0` for an intentional direct-only scan |
| CLI `--direct=false`             | Full tree in the tested published CLI/parser combination       | Full tree                       | Omit the redundant flag                                                                           |
| CLI numeric `--direct=N`         | Numeric depth                                                  | Numeric depth; deprecated alias | Prefer `--depth=N`                                                                                |
| API `{ depth: 0 }`               | `depth` ignored; full tree                                     | Root and direct dependencies    | Keep it if that is the intended scope; remove it to preserve the full scan                        |
| API `{ direct: true }`           | Traversed an additional dependency level in the nested fixture | Root and direct dependencies    | Use `{ depth: 1 }` to retain that nested scope, or `{ depth: 0 }` for direct-only                 |
| API `{ direct: false }`          | Limited the nested fixture to direct dependencies              | Full tree                       | Use `{ depth: 0 }` for direct-only                                                                |
| API with both properties         | Used `direct`, ignored `depth`                                 | `depth` takes precedence        | Keep only the intended numeric `depth`                                                            |

Old boolean API behavior also depended on hoisting and layout. Verify the selected packages against your installed tree,
rather than relying on a mechanical boolean replacement. The old CLI parser could discard a false value before depth
normalization; its observed behavior differs from reading the normalization helper alone.

Use a nonnegative integer `depth` for new configurations. The `direct` alias is deprecated in 1.0.0. If an old bare
`--direct` was intended to mean direct-only, the new behavior implements that intention, but policy coverage will shrink
relative to the full scan performed by the 6.0.0 CLI.

## 3. Change API imports and remove implementation-path imports

Keep the API style already used with 6.0.0 and change the package specifier:

```js
// Before: import { runLicenseCheck } from 'license-checker-rseidelsohn';
import { runLicenseCheck } from '@lizenz/checker';
```

Apply the same specifier change to named `init` imports and type imports such as `LicenseCheckOptions` or `ModuleInfos`.
The promise API, deprecated callback API and error-handling model already available in 6.0.0 carry over. Review any
`direct` / `depth` properties as described above.

The new package's `exports` map exposes only the **package root**. Replace imports such as
`license-checker-rseidelsohn/lib/index.js` with `@lizenz/checker`. Imports of other internal helpers or CLI files have
no supported deep-import counterpart; use the public API or installed executable. `@lizenz/checker/dist/...` is also
blocked. Changing only the package prefix on a deep import is insufficient.

## 4. Update debug settings and diagnostic expectations

Replace `DEBUG='license-checker-rseidelsohn:*'` (or `license-checker-rseidelsohn*`) with `DEBUG='@lizenz/checker:*'`.
The individual namespaces are `@lizenz/checker:error` and `@lizenz/checker:log`.

Help and unknown-option diagnostics now identify the executable as `license-checker@…`. Version output identifies the
new package version. Update wrappers or snapshots that match the old name/version. The existing stream/status
conventions carry over: help uses stdout/status 0; version uses stderr/status 1.

The checker also updates runtime dependencies, including Arborist and SPDX tooling. Review report differences on the
same installed tree, especially exact license strings used by policies. Reports including development tooling will also
reflect the replacement checker's own changed dependency set.

## What can be reused

From 6.0.0, the runtime minimum remains Node.js >=24 / npm >=11, and the CLI option names, custom-format and
clarification JSON structures, policy matching rules and output conventions carry over, subject to the depth differences
above. Reuse those configurations and adjust package/import names and debug settings.

The deprecation of `angularCli` in 1.0.0 does not change its inherited output behavior; prefer `plainVertical` for plain
license text. The [shared behavior reference](migration-compatibility.md) documents configuration, output and inherited
quirks if needed. The pre-6.0.0 API/CLI migration belongs to the predecessor project's guide.

## Rollout checklist

1. Complete the predecessor project's migration to 6.0.0 first if necessary.
2. Save a 6.0.0 report, replace the package and lockfile, and update command names and explicit `npx` package references.
3. Change API/type import specifiers, replace deep imports and review explicit `direct` / `depth` settings.
4. Update debug settings and diagnostic snapshots.
5. Compare package selection and parsed report values; exercise a successful scan and a deliberate policy failure, and
   verify any report files and copied licenses your integration consumes.
