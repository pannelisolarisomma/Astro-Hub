---
name: Orval generated UseQueryOptions must be Partial
description: React Query v5 requires queryKey in UseQueryOptions but orval doesn't generate Partial — fix via sed
---

**Problem:** Orval generates `query?: UseQueryOptions<...>` in hook option parameters. React Query v5 makes `queryKey` required in `UseQueryOptions`, so passing `{ refetchInterval: 1000 }` causes TS2741 "Property 'queryKey' is missing".

**Fix (applied to this project):** Two sed passes on `lib/api-client-react/src/generated/api.ts`:
1. `sed -i 's/{ query?:UseQueryOptions</{ query?:Partial<UseQueryOptions</g'`
2. `sed -i 's/TData>, request?: SecondParameter/TData>>, request?: SecondParameter/g'`

After this, run `pnpm run typecheck:libs` to rebuild the composite lib's `.d.ts` declarations — the Expo app uses the compiled declarations from `lib/api-client-react/dist/`, not the source.

**Why:** The lib is a composite TypeScript project (`"composite": true`). Source changes only take effect for the Expo consumer after `tsc --build` regenerates `.d.ts` files in `dist/`.

**How to apply:** Re-run both sed commands any time `pnpm --filter @workspace/api-spec run codegen` is run (codegen regenerates `api.ts` and overwrites the fix).
