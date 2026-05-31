# Astro Controller

A mobile astrophotography controller — an ASIAIR-like app for controlling cameras, mounts, focusers, filter wheels, and autoguiding via INDI, PHD2, and KStars/Ekos.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/astro-controller run dev` — run the Expo mobile app
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Mobile: Expo (React Native), Expo Router, NativeTabs with liquid glass
- API: Express 5
- DB: PostgreSQL + Drizzle ORM (schema TBD — settings stored in JSON file for now)
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)
- Charts: react-native-svg for guiding graph

## Where things live

- `lib/api-spec/openapi.yaml` — source of truth for all API contracts
- `artifacts/api-server/src/lib/indi.ts` — INDI TCP protocol client
- `artifacts/api-server/src/lib/phd2.ts` — PHD2 JSON-RPC client
- `artifacts/api-server/src/lib/targets.ts` — DSO catalog + sky calculations
- `artifacts/api-server/src/lib/sequence.ts` — imaging sequence state machine
- `artifacts/api-server/src/lib/settings.ts` — settings persistence (JSON file at data/settings.json)
- `artifacts/astro-controller/constants/colors.ts` — dark astronomy theme tokens
- `artifacts/astro-controller/app/(tabs)/` — Dashboard, Equipment, Capture, Guiding, Targets tabs

## Architecture decisions

- API server acts as bridge between mobile app and astronomy software — mobile can't open TCP connections directly to INDI (port 7624) or PHD2 (port 4400), so the Express server proxies all commands
- INDI protocol: XML over TCP, persistent connection maintained in `IndiClient` (EventEmitter singleton)
- PHD2 protocol: JSON-RPC over TCP, persistent connection in `Phd2Client` with event-driven guide step processing
- Settings stored in `data/settings.json` (no DB needed for this use case)
- DSO catalog is a curated in-memory list of ~40 popular deep-sky objects with real coordinates
- Guiding graph rendered with react-native-svg (no 3rd party chart library needed)
- Sequence automation runs as a server-side timer loop simulating capture timing

## Product

- **Dashboard**: Connection status for INDI/PHD2/Ekos, equipment summary, sky overview (moon phase, darkness hours)
- **Equipment**: INDI device list, camera controls (temp/cooler/gain), mount controls (RA/Dec/park), focuser position, filter wheel
- **Capture**: Single captures, sequence builder with multiple filter/exposure jobs, session history
- **Guiding**: PHD2 status, RMS error readout, live RA/Dec error graph, calibrate/dither controls
- **Targets**: Search DSO catalog, tonight's best targets by altitude, GoTo integration

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- INDI connection: equipment must be running `indiserver` on the target host (default port 7624)
- PHD2 connection: PHD2 must have "Server" enabled in Tools menu (default port 4400)
- The INDI client parses XML incrementally — it handles partial packets but large property updates may take a few seconds to appear
- Settings saved to `artifacts/api-server/data/settings.json` (created on first save)
- Run codegen after any OpenAPI spec change: `pnpm --filter @workspace/api-spec run codegen`

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
