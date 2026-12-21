---
"@dnd-grid/react": minor
---

Drop React 17 from the peer dependency range. The grid calls `useSyncExternalStore`, which React 17 does not have, so it already crashed there. React 18 and 19 are supported.
