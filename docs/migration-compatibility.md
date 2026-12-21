# Compatibility comparison for @lizenz/checker 1.0.0

The supported migration paths are:

- **`license-checker` → `@lizenz/checker` 1.0.0:** use the [direct migration guide](migration-from-license-checker.md).
- **`license-checker-rseidelsohn` before 6.0.0 → 6.0.0 → `@lizenz/checker` 1.0.0:** complete the migration to 6.0.0 in
- the [predecessor project](https://github.com/RSeidelsohn/license-checker-rseidelsohn#readme), then use the
- [6.0.0-to-1.0.0 guide](migration-from-license-checker-rseidelsohn.md).

The fork guide here covers only the second step. Documenting changes introduced before or in the fork's 6.0.0 release
belongs to the predecessor project. The shared behavior reference below supplies context for both paths; inherited
behavior is not an additional migration requirement for users already on 6.0.0.

## User-visible comparison

The fork column refers to final 6.0.0 using the release-candidate behavior specified above.

| Package                          | `license-checker`                      | `license-checker-rseidelsohn`                                   | `@lizenz/checker`                                       |
| -------------------------------- | -------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------- |
| Installed executable             | `license-checker`                      | `license-checker-rseidelsohn`                                   | Only `license-checker`                                  |
| Runtime requirement              | No `engines` declaration               | Node >=24, npm >=11                                             | Node >=24, npm >=11                                     |
| JavaScript API                   | CommonJS, callback `init` plus helpers | ESM named `runLicenseCheck`; deprecated `init`; generated types | Same entry points and type names; new package specifier |
| Deep imports                     | No root-only export restriction        | No root-only export restriction                                 | Only package root exposed by `exports`                  |
| License exclusion                | `exclude`                              | `excludeLicenses`                                               | `excludeLicenses`                                       |
| Package inclusion                | `packages`                             | `includePackages`                                               | `includePackages`                                       |
| Package selectors                | Exact versioned identifiers            | Names and version prefixes                                      | Same prefix matching                                    |
| CLI `--direct` / `--direct=true` | Direct dependencies                    | Full tree                                                       | Direct dependencies; deprecated alias for `--depth=0`   |
| Numeric API `depth`              | Unsupported                            | Ignored                                                         | Applied; overrides `direct`                             |
| API policy failures              | Can terminate the host                 | Promise rejection / callback error                              | Same error model                                        |
| Unknown CLI options              | May be silently ignored                | Rejected                                                        | Rejected with status 1                                  |
| CLI unknown-license options      | Applied                                | Applied                                                         | Same conversion/filtering                               |
| JSON indentation                 | 2 spaces                               | 4 spaces                                                        | 4 spaces                                                |
| License clarification files      | Unavailable                            | Supported                                                       | Same format                                             |
| Debug namespaces                 | `license-checker:*`                    | `license-checker-rseidelsohn:*`                                 | `@lizenz/checker:*`                                     |

The direct original-package migration includes all accumulated behavior changes. For users already on fork 6.0.0,
only the remaining differences belong to the migration: package/executable/import names, depth handling, export-path
restrictions, debug/diagnostic identities, option deprecations and dependency updates.

## Current scan and filter behavior

The checker reads **installed packages**. Install dependencies before scanning; this is not a lockfile-only scan or a
registry lookup. The root package is included if it has a name and version. Duplicate `name@version` entries collapse
into one record; the result does not describe every installation path.

By default, the full installed tree is scanned, including development dependencies. `production` and `development`
select the corresponding dependency views. `nopeer` skips peer dependencies. Test these options against your actual
layout; the current implementation uses Arborist instead of the original's `read-installed`.

Depth `0` includes root and direct dependencies, depth `1` also includes their immediate dependencies, and higher values
add levels. Hoisted packages and repeated packages can affect traversal; do not infer package counts from directory
depth alone. Prefer a nonnegative integer `depth`. The CLI clamps negative numeric values to zero, but API callers
should provide valid numeric values themselves rather than rely on CLI normalization.

Filtering runs in this order:

1. Collect and deduplicate packages, applying scan scope and clarifications.
2. Normalize missing/private/guessed licenses and apply `onlyunknown`.
3. Apply license inclusion/exclusion, then package inclusion, package exclusion, prefix exclusion and private exclusion.
4. Check `failOn`, `onlyAllow` or `onlyAllowExact` against the remaining packages.
5. Write requested reports and license files; return the package map.

Consequently, an excluded package is not checked by the policy. Excluding a parent package from the report does not
remove its dependencies. An empty result caused by package/license filters can succeed; an empty collected result
(including no matches for `onlyunknown`) rejects with `No packages found in this path...` and makes the CLI exit 1.

## Lists, package selectors and license policies

| Input                                   | Separator                               | Example                    |
| --------------------------------------- | --------------------------------------- | -------------------------- |
| `includePackages`, `excludePackages`    | Semicolon                               | `'react;@scope/pkg@1.2.3'` |
| `excludePackagesStartingWith`           | Semicolon                               | `'@internal/;company-'`    |
| `failOn`, `onlyAllow`, `onlyAllowExact` | Semicolon                               | `'MIT;ISC;Apache-2.0'`     |
| `includeLicenses`, `excludeLicenses`    | Comma; escape a literal comma with `\,` | `'MIT,ISC'`                |
| CLI `limitAttributes`                   | Comma                                   | `'licenses,repository'`    |

Quote lists in your shell. Package selectors are case-sensitive string matches: `react` matches `react@…` but not
`react-dom@…`; `react@16` matches a version prefix and can also match `react@160…`. Even a complete version is a prefix,
so `pkg@1.2.3` can also match `pkg@1.2.30` or a prerelease starting with that text. Scoped names are supported.
Do not pass `pkg@^1` expecting semver matching. Clarification keys, by contrast, do support semver ranges.

License report filters and license policies have different matching rules:

- `includeLicenses` / `excludeLicenses` use SPDX matching and literal fallback, handle guessed trailing `*` markers,
  and expand `BSD` into the supported BSD identifiers. Unknown licenses remain visible, even with an inclusion filter.
- Supplying both license inclusion and exclusion combines the results of the two passes (a union). It is not a
  conventional include-then-exclude pipeline. Prefer one license filter at a time.
- `failOn` matches the entire recorded license value against an entry. For a string value, `GPL-3.0` does not match
  every SPDX expression containing GPL, and `MIT` does not match `MIT*`.
- `onlyAllow` accepts a string containing any allowed entry. It does not fully evaluate SPDX `AND`/`OR` obligations.
  For example, allowing `MIT` also accepts the string `(MIT AND GPL-3.0-only)`. Array-valued licenses use array
  membership through the same `includes` call, rather than substring matching. Review policies against your real result
  shapes.
- The CLI rejects using `failOn` and `onlyAllow` together. The API gives `failOn` precedence if both are supplied.
- To opt into exact matching in `@lizenz/checker`, replace `onlyAllow` with `onlyAllowExact`. It requires at least
  one nonempty entry and cannot be combined with either older policy. Entries are trimmed and case-sensitive.
  Each reported value must match a complete entry, including any `*` suffix or SPDX operators. An array must
  be nonempty and every member must be allowed. The checker does not evaluate the meaning of an SPDX expression.

## Output, custom formats and file paths

The default report is a tree. Format precedence is **JSON > CSV > Markdown > summary > plain vertical > tree**.
`angularCli` is a deprecated compatibility option with a retained spelling mismatch: it produces tree output. Select
`plainVertical` explicitly. Plain vertical output reads the referenced license files; it is not a renderer for clarified
`licenseText` alone.

JSON remains an object keyed by `name@version`. Fields are optional; `licenses` may be a string or an array. Do not treat
every value as a string, require every metadata field, or compare reports only by raw text. `private: true` packages
are reported as `UNLICENSED` unless excluded. Guessed licenses keep the `*` marker; `unknown` turns guesses into
`UNKNOWN`, while `onlyunknown` keeps unknown and guessed entries. A literal `Undefined` detection value is also possible
and is distinct from `UNKNOWN`.

Use a JSON file with CLI `--customPath`; API callers can also pass `customFormat` directly. JSON receives additional
fields, CSV uses custom keys as columns after `"module name"`, and Markdown lists those fields. Defaults and `false`
toggles remain supported; `false` does not universally remove core fields such as `licenses`. Merely enabling a custom
format also collects license text/copyright where available, unless disabled. Use `--limitAttributes` to project the
formatted output; it acts before rendering and can affect formats beyond JSON. It does not project the returned API map.

The API always returns data rather than a formatted string. CLI-only flags such as `markdown`, `plainVertical`,
`angularCli` and `limitAttributes` are not part of the public `LicenseCheckOptions` type. `json`, `csv`, `summary` and
`csvComponentPrefix` control API output written with `out`; they do not change the promise's return type. Do not assume
that every CLI flag is a typed library option.

`out` creates parent directories and writes the formatted report, suppressing the normal stdout report. `files` copies
each discovered source license to `<directory>/<name>@<version>-LICENSE.txt` (scoped packages create a subdirectory).
Both options can be combined; `files` alone also leaves the formatted report on stdout. Missing license files generate
warnings, not a policy failure. Copies contain the original file, not a clarified or sliced license text. `NOTICE` paths
can appear in results, but `files` does not copy notice files.

`relativeModulePath` makes `path` relative to `start`; `relativeLicensePath` makes discovered license/notice paths
relative to the scan root. With `files`, formatted license paths can instead point to copies relative to the report
directory (with `out`) or the working directory. File existence/copy checks use the recorded path: combinations
involving relative paths, a different working directory, custom paths and `files` need verification. For a
straightforward copy workflow, start with absolute scan and file paths and omit relative-path flags.

Debug logging under `@lizenz/checker:log` writes to stdout. Keep `DEBUG` disabled when piping machine-readable reports.
ANSI colors and human-readable diagnostics are not stable parsing interfaces. `--help` writes to stdout and exits 0;
`--version` writes to stderr and exits **1**, retaining the historic version-command convention.

## Clarifications retained from the fork

Pass `clarificationsFile` / `--clarificationsFile` to load a JSON object keyed by `name@version` or `name@semverRange`.
The first matching entry for a package is selected. Overrides can supply licenses and metadata, an alternative
`licenseFile`, `licenseText`, and `licenseStart` / `licenseEnd` boundaries. Use a custom format when you need clarified
license text in reports. `licenseFile` is resolved during collection against the package path, so check existing custom
paths rather than rewriting them blindly.

If a clarification supplies `checksum`, it is compared to the SHA-256 of the selected source license content; a mismatch
or failure to verify rejects the scan. A checksum is not mandatory for every clarification despite one historic error
message suggesting otherwise. `clarificationsMatchAll` rejects unused entries, so narrowed scans and changed versions
may require updating that file. Keep overrides/checksums under review when dependency versions change.

## Error handling and verification limits

`runLicenseCheck` rejects on errors raised during scanning, policy evaluation, clarification validation or writing.
`init` calls `callback(error, {})` on those failures; on success it calls `callback(null, modules)`. Neither API entry
point calls `process.exit`. The CLI reports caught failures to stderr and exits 1 before printing a success report.

This does not mean every malformed input is strictly validated. In particular, the inherited JSON reader can return an
`Error` object as a value for an unreadable or invalid configuration; not all malformed custom-format/clarification
files are guaranteed to fail clearly. Validate configuration JSON independently. A later write failure can leave an
earlier report or copies on disk; output writing is not transactional, and failures do not remove files from previous
runs.

The compatibility tests preserve a number of historic quirks rather than fixing all of them for 1.0.0. The migration
guides call out behavior requiring action; they should not be read as a promise of byte-identical reports or as a new,
stricter policy engine.
