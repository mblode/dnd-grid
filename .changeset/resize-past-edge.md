---
"@dnd-grid/core": patch
"@dnd-grid/react": patch
---

Resizing from the north or west handle past the top or left edge now stops at the edge and keeps the opposite edge fixed, instead of sliding the item. Fixes the engine's `resize` and `useDndGrid().resize()` for the n/ne/nw handles, and `useDndGrid().resize()` for the w/sw/nw handles. The engine, the hook and the item's drag handler now share `resizeItemInDirection` for this.
