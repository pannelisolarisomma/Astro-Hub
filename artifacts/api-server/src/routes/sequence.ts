import { Router, type IRouter } from "express";
import {
  getCurrentSequence,
  getEmptySequence,
  createSequence,
  stopSequence,
  getSessionHistory,
  type FrameType,
} from "../lib/sequence";

const router: IRouter = Router();

router.get("/sequence", async (req, res): Promise<void> => {
  const seq = getCurrentSequence() ?? getEmptySequence();
  res.json(seq);
});

router.post("/sequence", async (req, res): Promise<void> => {
  const { targetName, ra, dec, jobs } = req.body as {
    targetName?: string;
    ra?: number;
    dec?: number;
    jobs?: Array<{
      filter?: string;
      exposure?: number;
      count?: number;
      frameType?: string;
      gain?: number;
      binning?: number;
    }>;
  };

  if (!jobs || !Array.isArray(jobs) || jobs.length === 0) {
    res.status(400).json({ error: "bad_request", message: "jobs array is required" });
    return;
  }

  for (const job of jobs) {
    if (!job.exposure || !job.count || !job.frameType) {
      res.status(400).json({ error: "bad_request", message: "Each job requires exposure, count, and frameType" });
      return;
    }
  }

  const sequence = createSequence({
    targetName,
    ra,
    dec,
    jobs: jobs.map(j => ({
      filter: j.filter,
      exposure: j.exposure!,
      count: j.count!,
      frameType: j.frameType as FrameType,
      gain: j.gain,
      binning: j.binning,
    })),
  });

  req.log.info({ sequenceId: sequence.id, targetName }, "Sequence started");
  res.json(sequence);
});

router.delete("/sequence", async (req, res): Promise<void> => {
  const stopped = stopSequence();
  res.json({ success: true, message: stopped ? "Sequence stopped" : "No active sequence" });
});

router.get("/sequence/history", async (req, res): Promise<void> => {
  res.json(getSessionHistory());
});

export default router;
