# Plugin system proposal — local development first

Status: proposed architecture, not an implemented plugin loader. Existing `core/surfaces/registry.ts` and safe canvas references are integration points; no plugin marketplace is required.

## Extension points

A plugin package declares a stable reverse-domain ID, version, supported SDK version, title, description, entry point and capabilities. Contributions include:

- `cards`: card types, renderer entry, allowed floating/canvas/docked modes, minimum size, state schema and migration version.
- `settings`: namespaced navigation entries and page renderers. The shell provides the Settings navigation and page layout; the plugin cannot replace core project/model/security pages.
- `contextMenus`: entries for blank canvas or targeted card types, labels and command IDs. Visibility predicates receive a small typed context; no unrestricted script evaluation.
- `commands`: input/output schemas, description, read/write/external effect, approval requirement and cancellation support. The same command ID is used by its UI, context menu and eventually Agent tools.
- `resources`: safe read adapters for @ references, bounded text summaries, pagination and resource revisions. Reading a card must not expose hidden credentials or unrelated projects.

Example manifest shape:

```json
{
  "id": "local.example.notes",
  "version": "0.1.0",
  "sdkVersion": "1",
  "name": "Notes",
  "entry": "./index.js",
  "capabilities": ["project.read", "cards.write"],
  "contributes": {
    "cards": [{"type": "notes", "title": "Notes", "stateVersion": 1}],
    "settings": [{"id": "preferences", "title": "Notes"}],
    "contextMenus": [{"target": "canvas", "title": "New note", "command": "create"}],
    "commands": [{"id": "create", "effect": "write", "requiresApproval": true}]
  }
}
```

All IDs are internally prefixed by the plugin ID. Unknown manifest fields do not create permissions. Bundled plugins and developer plugins follow the same public contracts; trusted internal Vue renderers are not a permission model for third-party packages.

## Local development and isolation

Provide a minimal SDK, manifest validator and example Notes plugin first. The developer chooses a local plugin folder through a future explicit desktop directory picker. Validate its manifest and paths, obtain approval for requested capabilities, then activate it for the current project. Development reload tears down only that plugin, not the whole app. Uninstall is distinct from disabling; retained card data can be exported.

Third-party UI runs in a sandboxed iframe without same-origin privileges or Node access. A MessageChannel handshake carries plugin identity, runtime session and protocol version. Host messages are schema validated, request IDs tracked, results size limited and timeouts/cancellation enforced. Plugin assets use a restricted local protocol; arbitrary file traversal, remote code injection and access to model credentials are not permitted by default.

File/network/command execution belongs in explicit host capabilities. Plugins request named operations; they never receive raw IPC, Node modules or the app's model key. A future model proxy can execute approved requests without handing out the secret.

## State and lifecycle

Separate plugin code/version, project-owned card data and canvas-owned view layout. Persist only schema-validated serializable data. Keep business state in a per-project/plugin/instance storage namespace; never serialize Vue components or runtime closures.

Lifecycle: validate -> register contributions -> activate -> create/mount instances -> show/hide/move -> deactivate/dispose. Moving modes preserves the running instance. Disabling a plugin leaves an unavailable-plugin placeholder rather than deleting saved cards. Version upgrades validate and migrate a copy, commit only after success, and retain recoverable previous data. Reject incompatible SDK versions before executing any entry point.

## Agent access

Phase 1: @ can discover plugin cards and obtain safe snapshots through the resource adapter. This is a read operation, not command execution.

Phase 2: the host maps enabled plugin commands to model tools with input schemas. Every request fixes workspace/canvas/instance IDs at submission, validates permissions and expected resource revision, requests approval for writes/external effects, supports cancellation, and records the actual result. Never interpret model prose as successful execution. Existing panel registry authorization checks are a starting point, not a complete third-party runtime.

The model can only see commands from enabled plugins and approved capabilities. UI visibility is not an authorization check. Commands must re-check permissions at execution. Undo tokens are offered only for commands that implement actual undo; external requests cannot claim to be reversible.

## First implementation slice and acceptance

1. Manifest/schema validation and namespaced contribution registry; no arbitrary code loading yet.
2. One local Notes plugin with a canvas card, one Settings page, one canvas right-click item, safe @ read and a typed append command.
3. Isolated renderer bridge, permission checks, lifecycle and storage migration.
4. Agent tool bridge after UI-driven commands pass the same authorization path.

Acceptance: load a local sample; create its card from right-click; configure it in Settings; @ reference its actual content; execute an approved typed command; preserve data across restart and display changes; disable/re-enable without data loss; deny cross-project access, invalid parameters, stale writes and unapproved capabilities. Marketplace, complex orchestration and unrestricted system execution remain out of scope.
