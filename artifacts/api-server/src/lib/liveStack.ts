import { logger } from "./logger";

export type StackState = "idle" | "running" | "paused";

export interface LiveStackStatus {
  state: StackState;
  frameCount: number;
  rejectedFrames: number;
  totalExposure: number;   // seconds
  exposure: number;        // per frame seconds
  filter?: string;
  calibrate: boolean;
  alignmentRms?: number;   // arcseconds
  lastFrameTime?: string;
  snrImprovement?: number; // x times vs single frame
}

let state: LiveStackStatus = {
  state: "idle",
  frameCount: 0,
  rejectedFrames: 0,
  totalExposure: 0,
  exposure: 120,
  calibrate: true,
};

let stackTimer: ReturnType<typeof setInterval> | null = null;

export function getLiveStackStatus(): LiveStackStatus {
  return { ...state };
}

export function startLiveStack(exposure: number, filter?: string, calibrate = true): void {
  if (state.state === "running") return;

  state = {
    ...state,
    state: "running",
    exposure,
    filter,
    calibrate,
    frameCount: 0,
    rejectedFrames: 0,
    totalExposure: 0,
    alignmentRms: undefined,
    lastFrameTime: undefined,
    snrImprovement: undefined,
  };
  logger.info({ exposure, filter, calibrate }, "Live stack started");

  stackTimer = setInterval(() => {
    if (state.state !== "running") return;

    // Occasionally reject a frame
    const isRejected = Math.random() < 0.08;
    if (isRejected) {
      state.rejectedFrames++;
      logger.info("Frame rejected (poor quality)");
      return;
    }

    state.frameCount++;
    state.totalExposure += state.exposure;
    state.lastFrameTime = new Date().toISOString();
    state.alignmentRms = +(0.3 + Math.random() * 0.4).toFixed(2);
    state.snrImprovement = +Math.sqrt(state.frameCount).toFixed(2);
    logger.info({ frameCount: state.frameCount, totalExp: state.totalExposure }, "Frame stacked");
  }, state.exposure * 1000 / 10); // simulate at 10x speed
}

export function pauseLiveStack(): void {
  state.state = "paused";
}

export function resumeLiveStack(): void {
  if (state.state === "paused") state.state = "running";
}

export function stopLiveStack(): void {
  if (stackTimer) clearInterval(stackTimer);
  state.state = "idle";
  logger.info({ frameCount: state.frameCount }, "Live stack stopped");
}
