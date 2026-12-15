---
"dahaleez-oxlint-config": minor
---

Add the standalone `xstate()` preset and detect XState 6 in the TypeScript,
React and Effect presets. Its 13 errors support `setupEffect`, transition
rejections, machine contracts, purity, actor lifecycle and eventless cycles.
Use `xstate: false` to exclude a legacy v5 workspace from automatic detection.
