---
name: Orval mutation call shape
description: How to correctly call orval-generated mutation hooks in this project
---

All generated mutation hooks wrap the request body in a `data` key, not passed flat.

**Rule:** `mutation.mutate({ data: RequestBodyObject })`

**Why:** Orval generates `UseMutationResult<..., { data: BodyType<RequestBody> }, ...>` — the mutation variable type is always `{ data: ... }`, never the flat body fields directly.

**How to apply:**
- Simple POST mutations: `jogMount.mutate({ data: { direction, rate } })`
- Mutations with URL path params: `togglePort.mutate({ portId, data: { enabled } })` — path params go at the top level alongside `data`
- Optional body: `startSolve.mutate({ data: {} })` or `startSolve.mutate({})` if body is optional

Common mistake: `mutation.mutate({ direction, rate })` — looks right but TypeScript error "Object literal may only specify known properties, 'direction' does not exist in type '{ data: ... }'"
