# Changelog

## 1.4.0

### Minor Changes

- fd6c659: Drop React 17 from the peer dependency range. The grid calls `useSyncExternalStore`, which React 17 does not have, so it already crashed there. React 18 and 19 are supported.

### Patch Changes

- ef28915: Point the package homepage and README at https://blode.co/dnd-grid, and describe both packages in plain terms. The README now says React 18 and 19: the grid calls `useSyncExternalStore`, which React 17 does not have.
- 1553067: Fix items left of the grid and duplicate layout ids. `correctBounds` now moves an item with a negative `x` to column 0 and keeps its width (capped at `cols`) instead of stretching it to the full width. `DndGrid` now always keeps the first layout item with a given id and drops later ones, even with validation off, and logs a console error naming the id in development. With validation on, a duplicate id still throws. New `dedupeLayout` helper in `@dnd-grid/core`.
- 8b1a84e: Resizing from the north or west handle past the top or left edge now stops at the edge and keeps the opposite edge fixed, instead of sliding the item. Fixes the engine's `resize` and `useDndGrid().resize()` for the n/ne/nw handles, and `useDndGrid().resize()` for the w/sw/nw handles. The engine, the hook and the item's drag handler now share `resizeItemInDirection` for this.
- Updated dependencies [ef28915]
- Updated dependencies [8b1a84e]
- Updated dependencies [1553067]
- Updated dependencies [8b1a84e]
- Updated dependencies [8b1a84e]
  - @dnd-grid/core@1.4.0

## 1.3.1

### Patch Changes

- 9803fb5: Avoid relying on the optional `TouchEvent` constructor when detecting touch input.
- 174030b: Point the package README docs link at the blode.co/dnd-grid/docs zone mount.
  - @dnd-grid/core@1.3.1

## 1.3.0

### Minor Changes

- c4ff3d1: Publish both packages on one version line.

  `@dnd-grid/react` re-exports `createLiveSpring`, `calculateVelocityFromHistory`
  and `velocityToRotation` from core. Core 1.2.0 made those tunable (`setConfig`,
  and optional `windowMs`/`velocityScale`/`maxRotation`), but react's dependency
  floor was still `^1.1.8`, so a consumer pinning core 1.1.8 got the untunable
  versions through an entry point that advertises the new ones. The floor now
  tracks the version react is built against.

  The two packages had also drifted apart (core 1.2.0, react 1.1.10) because they
  were released in separate runs. They are now a `fixed` changesets group, so they
  share a version from here on.

### Patch Changes

- Updated dependencies [c4ff3d1]
  - @dnd-grid/core@1.3.0

## 1.1.10

### Patch Changes

- ed48878: Fix unresolvable type references in the published package.

  A `paths` mapping in the package's tsconfig made TypeScript emit the resolved
  path into the declaration output, so `dist/main.d.ts` shipped
  `from '../../dnd-grid-core/dist/index.d.ts'`. That resolves to
  `node_modules/@dnd-grid/dnd-grid-core/…`, which is not in the tarball, so every
  export re-exported from `@dnd-grid/core` (compactors, constraints, spring
  helpers, `createLayoutEngine`, `validateLayout`, `findEmptyPosition`) failed to
  resolve for consumers. The emitted declarations now use the bare
  `@dnd-grid/core` specifier.

  Test declarations are also no longer published: `dist/__tests__` has been
  excluded from the build output.

## 1.1.9

### Patch Changes

- 3d5505c: Fix stacking order for interactive grid items by ensuring active drag layers are deterministic and adding a regression test for z-index precedence. Also pin the external drag overlay z-index in the web example to avoid overlay regressions.

## 1.1.8

### Patch Changes

- 1914eac: This patch release includes minor internal maintenance updates with no functional changes to the dnd-grid package.
- Updated dependencies [1914eac]
  - @dnd-grid/core@1.1.8

## 1.1.7

### Patch Changes

- ea5c3ad: Fix responsive layout prop sync: use shape-preserving snapshot with deepEqual to correctly detect in-place layout mutations
- Updated dependencies [ea5c3ad]
  - @dnd-grid/core@1.1.7

## 1.1.6

### Patch Changes

- 08e09ec: fix swing physics
- Updated dependencies [08e09ec]
  - @dnd-grid/core@1.1.6

## 1.1.5

### Patch Changes

- d450b2e: Improve external drag API
- Updated dependencies [d450b2e]
  - @dnd-grid/core@1.1.5

## 1.1.4

### Patch Changes

- 72b78fc: update readme
- Updated dependencies [72b78fc]
  - @dnd-grid/core@1.1.4

## 1.1.3

### Patch Changes

- 5e0444a: remove fixed width dnd grid
- Updated dependencies [5e0444a]
  - @dnd-grid/core@1.1.3

## 1.1.2

### Patch Changes

- 75b54a9: improve the dx
- Updated dependencies [75b54a9]
  - @dnd-grid/core@1.1.2

## 1.1.1

### Patch Changes

- 44e41b9: chore: align core/react release workflow
- Updated dependencies [44e41b9]
  - @dnd-grid/core@1.1.1

## 1.1.0

### Minor Changes

- f62c7a2: Fix swing settling and placeholder alignment; export rotation weight helper

### Patch Changes

- 3a1f33f: placeholder improvements

## 1.0.7

### Patch Changes

- 708d8dd: Revert size-weighted swing

## 1.0.6

### Patch Changes

- d7ad09a: fix type errors

## 1.0.5

### Patch Changes

- 4910131: improve compactor logic

## 1.0.3 (Unreleased)

### Breaking

- Removed `deg` from the public `LayoutItem` API (rotation is internal only).

### Added

- Edge auto-scrolling during drag via the `autoScroll` prop and `useEdgeScroll`.

## 1.0.2 (Dec 21, 2025)

### Added

- GitHub Actions workflow to publish `@dnd-grid/react` to npm on version tags.
- `useDndGridItemState` hook (and `DndGridItemContext` export) for per-item state access.
- `data-*` attributes on the grid, items, and resize handles for stateful styling.
- Split styles into layered `base.css` and `theme.css`, with new `@dnd-grid/react` CSS exports.
- Trusted publishing via npm OIDC in GitHub Actions (no long-lived tokens).

## 1.0.0 (Dec 20, 2025)

Initial release of `dnd-grid`, a drag-and-drop, resizable grid layout library for React.

### Features

- **Drag-and-drop**: fully draggable grid items with smooth animations
- **Resizable**: 8-direction resize handles (n, s, e, w, ne, nw, se, sw)
- **Rotation support**: items can be rotated with the `deg` property
- **Touch support**: mobile-friendly with configurable touch delay (`dragTouchDelayDuration`)
- **Collision detection**: automatic collision handling and item displacement
- **Compaction**: vertical, horizontal, or no compaction modes
- **Static items**: mark items as static to prevent dragging/resizing
- **Bounds checking**: keep items within container bounds with `bounded`
- **Overlap support**: allow items to overlap with `allowOverlap`
- **CSS transforms**: GPU-accelerated positioning via CSS transforms
- **TypeScript**: full TypeScript support with exported types

### Exported types

- `DndGrid` - main grid component
- `GridItem` - individual grid item component
- `Layout` - array of layout items
- `LayoutItem` - single layout item definition
- `DndGridProps` - props for DndGrid component
- `GridDragEvent` - event object for drag callbacks
- `GridResizeEvent` - event object for resize callbacks
- `ResizeHandleAxis` - resize handle position type
- `CompactType` - compaction mode type
- `Position` - position object type
- `DroppingPosition` - drop position type

### Acknowledgements

Based on [react-grid-layout](https://github.com/react-grid-layout/react-grid-layout) by Samuel Reed (STRML). Differences: weighted swing physics, better styling defaults (`base.css`/`theme.css`, CSS vars, data attributes), touch drag delay, edge auto-scroll, item state hook.
