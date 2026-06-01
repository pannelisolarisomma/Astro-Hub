---
name: Orval query hooks with URL params
description: Hooks for endpoints with query string params take params as the first positional argument
---

**Rule:** When an endpoint has URL query parameters (e.g. `?limit=100&q=m31`), the generated hook signature is:

```ts
useHookName(params: ParamsType, options?: { query?: Partial<UseQueryOptions<...>> })
```

The `params` object is the **first argument**, not nested inside the options.

**How to apply:**
- ✅ Correct: `useGetGuidingGraph({ limit: 100 }, { query: { refetchInterval: 2000 } })`
- ✅ Correct: `useSearchTargets({ q: searchTerm }, { query: { enabled: searchTerm.length > 2 } })`
- ❌ Wrong: `useGetGuidingGraph({ query: { params: { limit: 100 } } }, ...)`

**Why:** Orval generates params as a positional argument to match the underlying fetch function signature. The `options` argument only controls React Query behavior (refetchInterval, enabled, etc.).

**The param type** name follows the pattern `Get{EndpointName}Params` (e.g. `GetGuidingGraphParams`, `SearchTargetsParams`). Check generated schemas file to see the field names.
