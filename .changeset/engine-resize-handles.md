---
"@dnd-grid/core": patch
---

Fix the headless layout engine's resize from the west and north handles. Resizing from `w` or `sw` grew the item rightward past the last column, and `n` or `ne` grew it downward; the opposite edge now stays fixed, and a west resize past column 0 stops at the edge, as the React grid does. `resize` now refuses static items, as `move` already did. Without a compactor, a move no longer swaps a static item out of its place.
