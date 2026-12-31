# Topglint module API v1

## Install a module

Open **Settings → Tabs → Island modules**. Select **World clock**, **GitHub release** or **npm version** to try a bundled example, or select **Import JSON** to load a local file. Check the source, target and requested access. Choose **Allow and install** or **Cancel**. If Tools is hidden, use **Show Tools on the island**.

Open **Tools → Modules** on the island. Clocks update on the minute. A release card contacts its service only when you select **Check**. Closing the panel cancels unfinished requests and clears readings. **Remove** in Settings revokes access and deletes the local entry. Removing the last entry hides the Modules option.

## Write a manifest

Copy [the GitHub example](../examples/modules/github.json) and change the ID, display name and repository. Save it as UTF-8 JSON, then import it.

```json
{
  "version": 1,
  "id": "my-project",
  "name": "Project release",
  "permissions": ["github.release"],
  "expanded": { "source": "github", "target": "MrWinRock/topglint" }
}
```

| Source | Required permission | Target | Result |
| --- | --- | --- | --- |
| [clock](../examples/modules/clock.json) | `time.read` | A time zone recognized by the WebView, such as `Asia/Bangkok` | Localized day and time |
| [github](../examples/modules/github.json) | `github.release` | Public `owner/repository` | Latest release tag from `api.github.com/repos/{owner}/{repository}/releases/latest` |
| [npm](../examples/modules/npm.json) | `npm.version` | Public unscoped package such as `react` | Latest version from `registry.npmjs.org/{package}/latest` |

- Use exactly these five fields. The expanded view takes only source and target. Declare exactly the matching permission. Unknown fields or extra permissions reject the entire file.
- IDs start with a lowercase ASCII letter and contain up to 48 lowercase letters, digits, dots or hyphens. Names are plain text, up to 48 UTF-16 code units. Control characters and angle brackets are rejected.
- GitHub owners start with a letter or digit and may contain hyphens. Repository names start with a letter, digit or underscore and may also contain dots or hyphens. npm package names start with a lowercase letter or digit and allow lowercase letters, digits, dots, underscores and hyphens. Targets are limited to 140 characters.
- Each file is limited to 8 KiB. Up to 12 modules may be installed. Remove a previous ID before installing its replacement. Installation grants access only to the target in the reviewed manifest.
- No tokens or private project names should go in these files. Network checks use HTTPS without credentials, redirects or a referrer. A missing release, service rate limit, timeout after ten seconds, unexpected response or payload above 256 KiB shows an unavailable message. Check the target and retry later.

## Host contract

The [runtime](../src/modules/extensions/runtime.ts) implements the expanded view of the island module contract in [the architecture plan](01-analyse-et-plan.md). Version 1 gives declarative modules a shared, scrollable Tools panel. Activity and peek surfaces remain reserved for built-in features.

1. The [validator](../src/modules/extensions/manifest.ts) reconstructs a typed manifest from known fields. The host validates files on import and revalidates stored entries on load and before creating each module.
2. `createModule(manifest)` returns an `IslandModule` with an ID, `views.expanded.size`, `views.expanded.render(reading)` and `subscribe(context)`. The host owns the size, renderer and subscription. Authors provide data only.
3. The host subscribes while the card is mounted. `context.publish` updates that card with an idle, loading, ready or error reading. `context.onCheck` registers a handler for its Check button. Each card permits one outstanding request. The unsubscribe function clears the timer or removes the handler and aborts the request.
4. Each card has its own state. React renders names, targets and responses as text. Manifests cannot inject markup, scripts, CSS, web frames, URLs, native commands or event callbacks. No module code runs. Adding a new source requires a reviewed host change, a permission rule and tests.

The library lives in local WebView storage under `topglint.modules.v1`. Settings and the island synchronize through storage events. Module files and readings are excluded from preference backups. A corrupt library disables loading until reset in Settings.

Run `pnpm exec vitest run src/modules/extensions` to exercise validation, subscription cleanup, failures and service adapters.
