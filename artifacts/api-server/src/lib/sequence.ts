import { logger } from "./logger";

export type SequenceStatus = "idle" | "running" | "paused" | "completed" | "failed" | "aborted";
export type FrameType = "Light" | "Dark" | "Flat" | "Bias";
export type JobStatus = "pending" | "running" | "completed" | "failed";

export interface SequenceJob {
  id: string;
  filter?: string;
  exposure: number;
  count: number;
  completed: number;
  frameType: FrameType;
  gain?: number;
  binning: number;
  status: JobStatus;
}

export interface Sequence {
  id: string;
  status: SequenceStatus;
  targetName?: string;
  ra?: number;
  dec?: number;
  jobs: SequenceJob[];
  currentJobIndex: number;
  startedAt?: Date;
  completedAt?: Date;
}

export interface SessionSummary {
  id: string;
  targetName?: string;
  date: string;
  totalFrames: number;
  totalTime: number;
  filters: string[];
}

let currentSequence: Sequence | null = null;
let sequenceTimer: NodeJS.Timeout | null = null;
const sessionHistory: SessionSummary[] = [];

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}

export function getCurrentSequence(): Sequence | null {
  return currentSequence;
}

export function getEmptySequence(): Sequence {
  return {
    id: "none",
    status: "idle",
    jobs: [],
    currentJobIndex: 0,
  };
}

export function createSequence(params: {
  targetName?: string;
  ra?: number;
  dec?: number;
  jobs: Array<{
    filter?: string;
    exposure: number;
    count: number;
    frameType: FrameType;
    gain?: number;
    binning?: number;
  }>;
}): Sequence {
  stopSequence();

  const jobs: SequenceJob[] = params.jobs.map(j => ({
    id: generateId(),
    filter: j.filter,
    exposure: j.exposure,
    count: j.count,
    completed: 0,
    frameType: j.frameType,
    gain: j.gain,
    binning: j.binning ?? 1,
    status: "pending",
  }));

  currentSequence = {
    id: generateId(),
    status: "running",
    targetName: params.targetName,
    ra: params.ra,
    dec: params.dec,
    jobs,
    currentJobIndex: 0,
    startedAt: new Date(),
  };

  runNextJob();
  return currentSequence;
}

function runNextJob() {
  if (!currentSequence) return;

  const idx = currentSequence.currentJobIndex;
  if (idx >= currentSequence.jobs.length) {
    completeSequence();
    return;
  }

  const job = currentSequence.jobs[idx];
  if (!job) return;

  job.status = "running";
  const frameTime = job.exposure * 1000;
  logger.info({ job: job.id, exposure: job.exposure }, "Starting capture job");

  function captureFrame() {
    if (!currentSequence || currentSequence.status !== "running") return;
    if (!currentSequence.jobs[currentSequence.currentJobIndex]) return;

    const currentJob = currentSequence.jobs[currentSequence.currentJobIndex];
    if (!currentJob || currentJob.completed >= currentJob.count) {
      currentJob && (currentJob.status = "completed");
      currentSequence.currentJobIndex++;
      runNextJob();
      return;
    }

    sequenceTimer = setTimeout(() => {
      if (!currentSequence || currentSequence.status !== "running") return;
      const j = currentSequence.jobs[currentSequence.currentJobIndex];
      if (j) {
        j.completed++;
        logger.debug({ jobId: j.id, completed: j.completed, total: j.count }, "Frame captured");
        captureFrame();
      }
    }, frameTime);
  }

  captureFrame();
}

function completeSequence() {
  if (!currentSequence) return;
  currentSequence.status = "completed";
  currentSequence.completedAt = new Date();

  const totalFrames = currentSequence.jobs.reduce((s, j) => s + j.completed, 0);
  const totalTime = currentSequence.jobs.reduce((s, j) => s + j.completed * j.exposure, 0);
  const filters = [...new Set(currentSequence.jobs.map(j => j.filter).filter(Boolean) as string[])];

  sessionHistory.unshift({
    id: currentSequence.id,
    targetName: currentSequence.targetName,
    date: new Date().toISOString().split("T")[0],
    totalFrames,
    totalTime,
    filters,
  });

  if (sessionHistory.length > 50) sessionHistory.pop();
  logger.info({ sequenceId: currentSequence.id }, "Sequence completed");
}

export function stopSequence(): boolean {
  if (sequenceTimer) {
    clearTimeout(sequenceTimer);
    sequenceTimer = null;
  }
  if (currentSequence && currentSequence.status === "running") {
    currentSequence.status = "aborted";
    currentSequence.completedAt = new Date();
    currentSequence = null;
    return true;
  }
  return false;
}

export function getSessionHistory(): SessionSummary[] {
  return sessionHistory;
}
