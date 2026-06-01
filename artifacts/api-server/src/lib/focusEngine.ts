import { logger } from "./logger";

export type FocusMode = "idle" | "running" | "complete" | "failed";

export interface VCurvePoint {
  position: number;
  fwhm: number;
  hfd: number;
}

export interface FocusStatus {
  mode: FocusMode;
  currentPosition: number;
  targetPosition?: number;
  fwhm?: number;
  hfd?: number;
  temperature?: number;
  tempDelta?: number;
  lastFocusTime?: string;
  optimalPosition?: number;
  stepSize: number;
  steps: number;
  currentStep: number;
  curve: VCurvePoint[];
}

let state: FocusStatus = {
  mode: "idle",
  currentPosition: 32000,
  stepSize: 200,
  steps: 11,
  currentStep: 0,
  curve: [],
  temperature: 18.4,
  fwhm: 3.2,
  hfd: 2.8,
};

let timer: ReturnType<typeof setInterval> | null = null;

function gaussianFwhm(pos: number, optimal: number): number {
  const sigma = 1800;
  const minFwhm = 2.1;
  const maxFwhm = 7.5;
  return minFwhm + (maxFwhm - minFwhm) * (1 - Math.exp(-Math.pow(pos - optimal, 2) / (2 * sigma * sigma)));
}

export function getFocusStatus(): FocusStatus {
  return { ...state, curve: [...state.curve] };
}

export function startAutoFocus(stepSize: number, steps: number): void {
  if (state.mode === "running") return;

  const optimalPos = 32000 + Math.round((Math.random() - 0.5) * 1000);
  const startPos = state.currentPosition - Math.floor(steps / 2) * stepSize;

  state = {
    ...state,
    mode: "running",
    stepSize,
    steps,
    currentStep: 0,
    curve: [],
    optimalPosition: undefined,
  };

  let step = 0;
  const targetPositions: number[] = [];
  for (let i = 0; i < steps; i++) {
    targetPositions.push(startPos + i * stepSize);
  }

  timer = setInterval(() => {
    if (step >= steps) {
      const best = state.curve.reduce((a, b) => (a.fwhm < b.fwhm ? a : b));
      state.mode = "complete";
      state.optimalPosition = best.position;
      state.currentPosition = best.position;
      state.fwhm = best.fwhm;
      state.hfd = best.hfd;
      state.lastFocusTime = new Date().toISOString();
      logger.info({ optimalPosition: best.position }, "AutoFocus complete");
      if (timer) clearInterval(timer);
      return;
    }

    const pos = targetPositions[step];
    const fwhm = gaussianFwhm(pos, optimalPos) + (Math.random() - 0.5) * 0.3;
    const hfd = fwhm * 0.87 + (Math.random() - 0.5) * 0.2;
    state.currentPosition = pos;
    state.currentStep = step + 1;
    state.fwhm = fwhm;
    state.hfd = hfd;
    state.curve.push({ position: pos, fwhm: +fwhm.toFixed(2), hfd: +hfd.toFixed(2) });
    logger.info({ pos, fwhm: fwhm.toFixed(2) }, "Focus step");
    step++;
  }, 1500);
}

export function stopAutoFocus(): void {
  if (timer) clearInterval(timer);
  state.mode = "idle";
}

export function moveFocuserTo(position: number): void {
  state.currentPosition = Math.max(0, Math.min(100000, position));
}

export function getFocusTemperature(): number {
  state.temperature = (state.temperature ?? 18) + (Math.random() - 0.5) * 0.05;
  return +state.temperature.toFixed(1);
}
