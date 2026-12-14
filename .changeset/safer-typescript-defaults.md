---
"dahaleez-oxlint-config": minor
---

Enable 17 native checks and a typed array reversal rule in `typescript()`, `react()` and `effect()`. The checks cover loop exits and captures, callback signatures, option defaults, JSON responses, explicit precision and separators, class list toggling, and collection initialization.

Use function properties for callback signatures outside declaration files. Under `strictFunctionTypes`, converting a method may reveal an incompatible handler. Snapshot changing values before closing over them in loops, including synchronous callbacks.

Use the returned copy from `toReversed()` and `toSorted()` on ES2023 runtimes. Both checks recognize statically named bracket calls and exempt immutable Effect helpers. Array checks now include tuples and generic array constraints when type information is available.
