---
"@dnd-grid/core": patch
---

Fix layouts with items above the grid (negative `y`, which validation allows). `correctBounds` now moves them to row 0, and vertical compaction clamps before checking collisions, so two such items no longer end up on the same cell.
