import { logger } from "./logger";

export type PAState = "idle" | "slewing" | "capturing" | "solving" | "adjusting" | "complete" | "failed";

export interface PolarAlignStatus {
  state: PAState;
  step: number;          // 0=idle, 1=initial capture, 2=rotate RA, 3=final solve
  totalSteps: number;
  altError?: number;     // arcseconds
  azError?: number;      // arcseconds
  totalError?: number;   // arcseconds
  altDirection?: "up" | "down";
  azDirection?: "left" | "right";
  message: string;
  progress: number;      // 0-100
}

let state: PolarAlignStatus = {
  state: "idle",
  step: 0,
  totalSteps: 3,
  message: "Ready to start polar alignment",
  progress: 0,
};

let stepTimer: ReturnType<typeof setTimeout> | null = null;

export function getPAStatus(): PolarAlignStatus {
  return { ...state };
}

function simulateStep(stepNum: number): void {
  const messages: Record<number, string[]> = {
    1: ["Slewing to initial position...", "Capturing reference frame...", "Plate solving..."],
    2: ["Rotating RA axis 60°...", "Waiting for mount to settle...", "Capturing second frame...", "Plate solving..."],
    3: ["Computing alignment errors...", "Calculating correction vectors...", "Measuring final errors..."],
  };

  const stepMessages = messages[stepNum] ?? [];
  let msgIdx = 0;

  const progress0 = (stepNum - 1) / 3 * 100;
  const progress1 = stepNum / 3 * 100;

  const advance = () => {
    if (msgIdx < stepMessages.length) {
      state.message = stepMessages[msgIdx];
      state.progress = progress0 + ((msgIdx + 1) / stepMessages.length) * (progress1 - progress0);
      msgIdx++;
      if (msgIdx === 1) state.state = "slewing";
      else if (msgIdx === 2) state.state = "capturing";
      else state.state = "solving";
      stepTimer = setTimeout(advance, 2000);
    } else {
      state.step = stepNum;
      state.progress = progress1;

      if (stepNum === 3) {
        // Simulate residual alignment errors (arcseconds, realistic range 1–30)
        const altErr = 5 + Math.random() * 25;
        const azErr = 3 + Math.random() * 20;
        state.altError = +altErr.toFixed(1);
        state.azError = +azErr.toFixed(1);
        state.totalError = +(Math.sqrt(altErr * altErr + azErr * azErr)).toFixed(1);
        state.altDirection = Math.random() > 0.5 ? "up" : "down";
        state.azDirection = Math.random() > 0.5 ? "left" : "right";
        state.state = "adjusting";
        state.message = `Adjust ALT ${state.altDirection} ${state.altError.toFixed(1)}″,  AZ ${state.azDirection} ${state.azError.toFixed(1)}″`;
        logger.info({ altErr: state.altError, azErr: state.azError }, "PA errors computed");
      } else {
        state.state = "idle";
        state.message = `Step ${stepNum} complete — ready for next step`;
      }
    }
  };

  advance();
}

export function startPolarAlign(): void {
  if (stepTimer) clearTimeout(stepTimer);
  state = { state: "idle", step: 0, totalSteps: 3, message: "Starting polar alignment...", progress: 0 };
  setTimeout(() => simulateStep(1), 500);
}

export function advancePolarAlign(): void {
  if (state.step >= state.totalSteps) return;
  const next = state.step + 1;
  if (stepTimer) clearTimeout(stepTimer);
  setTimeout(() => simulateStep(next), 300);
}

export function markAligned(): void {
  if (stepTimer) clearTimeout(stepTimer);
  state.state = "complete";
  state.altError = 0;
  state.azError = 0;
  state.totalError = 0;
  state.message = "Polar alignment complete!";
  state.progress = 100;
}

export function stopPolarAlign(): void {
  if (stepTimer) clearTimeout(stepTimer);
  state = { state: "idle", step: 0, totalSteps: 3, message: "Alignment cancelled", progress: 0 };
}
