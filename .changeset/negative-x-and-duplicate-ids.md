---
"@dnd-grid/core": patch
"@dnd-grid/react": patch
---

Fix items left of the grid and duplicate layout ids. `correctBounds` now moves an item with a negative `x` to column 0 and keeps its width (capped at `cols`) instead of stretching it to the full width. `DndGrid` now always keeps the first layout item with a given id and drops later ones, even with validation off, and logs a console error naming the id in development. With validation on, a duplicate id still throws. New `dedupeLayout` helper in `@dnd-grid/core`.
