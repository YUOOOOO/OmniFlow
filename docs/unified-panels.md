# Unified panel system

The built-in Agent and Settings use one `SurfaceHost` each. The hosts stay mounted when hidden and use Vue Teleport to move the same content DOM between `body` and a VueFlow `SurfaceNode`. Modes are `floating`, `canvas`, and `docked`. A mode change does not restart a model request, recreate form state, or duplicate a business instance.

## Ownership and persistence

`src/stores/surfaces.ts` owns per-workspace layout, visibility, independent floating/canvas rectangles, docking width, selected page and explicitly named scroll offsets. The current workspace is also the initial canvas scope; multiple-canvas navigation is not implemented by this change.

Layout is stored under `omniflow_surfaces_v1_<workspaceId>`. It contains only normalized view fields. Settings that were floating/docked do not open automatically on an application restart. Settings cards restore their saved visibility; hidden cards remain hidden. Agent restores its saved mode and visibility. Floating rectangles are constrained to the viewport and the Electron title-bar controls are avoided. Legacy Agent window rectangles are migrated.

Project JSON export includes a normalized `surfaces` field. Existing version-1 files without this field still load. Import creates a new project and does not reuse the source project's identity. Layout/view changes are persisted separately from business content autosave.

Unsubmitted forms, image drafts and credentials are not serialized into layouts. In-session mode changes preserve unsaved form fields, attachment drafts and the content instance; application restart restores only saved business data and allowed view state. Saved or partially generated messages do not automatically restart model requests.

## Extension boundary

`src/core/surfaces/registry.ts` defines the future renderer registration and runtime-adapter boundary. Definitions declare display modes, minimum dimensions, view serialization and typed actions. Runtime targets include workspace, canvas and instance IDs. Reads are bounded; actions check target ownership, expected revision, parameter validity, cancellation, read-only policy and approval requirements.

The two built-in hosts register safe layout-only reads and real local view actions: show/hide/float/embed/dock/reset. These actions do not read API keys or arbitrary application stores. They are not automatically exposed to the model. No tool runner, third-party code loader, plugin marketplace, external side effects or undo engine is claimed by this module. Extension lifecycle hooks are contracts for future adapters; third-party renderers are not installed or executed in this release.

## Pointer gestures, menus and closing

- Canvas gestures are intercepted in capture phase before card content can stop propagation. Ctrl+wheel zooms around the cursor; Space+left-drag and Ctrl+left-drag pan even over card content. Normal input spaces and ordinary scrolling remain content interactions.
- Both blank canvas and cards expose context menus with real local actions, viewport-clamped placement, Escape and outside dismissal.
- Closing a canvas card asks for confirmation. Cancelling keeps the card; confirming hides built-in surfaces without stopping Agent work. Ordinary panel closing removes that panel after confirmation.
- Explicit Settings entry opens a floating window. Navigating Settings sections does not change its display mode. Saved canvas layout restoration remains independent of this explicit-open rule.
- Selected cards use an external outline with a fixed one-pixel border. Selection never changes their measured geometry or introduces a pointer-blocking overlay.

## Verification

- `node node_modules/vue-tsc/bin/vue-tsc.js --noEmit`
- `node --test tests/surface-registry.test.mjs`
- `node node_modules/vite/bin/vite.js build`

Browser checks should cover DOM identity, unsaved settings, Agent drafts and attachments, controlled streaming across mode changes, hiding without disposal, pointer movement at non-unit canvas zoom, layout/menu/scroll restoration, and project import/export. Real provider connectivity and the native Windows caption area require separate environment checks.
