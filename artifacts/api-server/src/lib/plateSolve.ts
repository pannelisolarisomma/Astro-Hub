import { logger } from "./logger";

export type SolveState = "idle" | "solving" | "solved" | "failed";

export interface PlateSolveStatus {
  state: SolveState;
  ra?: number;
  dec?: number;
  angle?: number;
  pixelScale?: number;
  fov?: string;
  error?: string;
  solveTime?: number;
  elapsedMs?: number;
  matchedStars?: number;
}

let state: PlateSolveStatus = { state: "idle" };
let solveTimer: ReturnType<typeof setTimeout> | null = null;
let startTime = 0;

export function getPlateSolveStatus(): PlateSolveStatus {
  const s = { ...state };
  if (state.state === "solving") {
    s.elapsedMs = Date.now() - startTime;
  }
  return s;
}

export function startPlateSolve(): void {
  if (solveTimer) clearTimeout(solveTimer);
  startTime = Date.now();
  state = { state: "solving" };
  logger.info("Plate solve started");

  const solveMs = 3000 + Math.random() * 4000;
  solveTimer = setTimeout(() => {
    const success = Math.random() > 0.1; // 90% success rate
    if (success) {
      const ra = 5.588 + (Math.random() - 0.5) * 0.1; // Near Orion
      const dec = -5.39 + (Math.random() - 0.5) * 0.1;
      state = {
        state: "solved",
        ra: +ra.toFixed(4),
        dec: +dec.toFixed(4),
        angle: +(Math.random() * 360).toFixed(1),
        pixelScale: +(1.45 + Math.random() * 0.1).toFixed(3),
        fov: "0°54\'×0°36\'",
        solveTime: +(solveMs / 1000).toFixed(2),
        matchedStars: Math.round(40 + Math.random() * 60),
      };
      logger.info({ ra: state.ra, dec: state.dec }, "Plate solve success");
    } else {
      state = { state: "failed", error: "Insufficient stars matched — check focus or exposure" };
      logger.warn("Plate solve failed");
    }
  }, solveMs);
}

export function resetPlateSolve(): void {
  if (solveTimer) clearTimeout(solveTimer);
  state = { state: "idle" };
}
